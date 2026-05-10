'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { auth, db } from '@/lib/firebase';
import { 
  onAuthStateChanged, 
  User as FirebaseUser 
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc,
  deleteDoc,
  orderBy,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';

export type Role = 'baptised' | 'auxiliary' | 'regular' | 'special';

export interface ReportEntry {
  id: string;
  userId: string;
  date: string;
  attendance: boolean;
  hours: number;
  returnVisits: number;
  bibleStudies: number;
  publications: number;
  createdAt: any;
}

export interface UserProfile {
  name: string;
  role: Role;
  overseerName: string;
  overseerEmail: string;
  congregationSchedule: {
    day: string;
    startTime: string;
  }[];
  preferredDays: string[];
  notificationsEnabled: boolean;
  emailRemindersEnabled?: boolean;
  fcmToken?: string;
}

export interface BibleStudent {
  id: string;
  userId: string;
  name: string;
  meetingDays: string[]; // ["Monday", "Wednesday"]
  phoneNumber?: string;
  isWhatsApp?: boolean;
  createdAt: any;
}

interface AppContextType {
  user: UserProfile | null;
  fbUser: FirebaseUser | null;
  reports: ReportEntry[];
  bibleStudents: BibleStudent[];
  updateUser: (profile: Partial<UserProfile>) => Promise<void>;
  addReport: (report: Omit<ReportEntry, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  updateReport: (id: string, report: Partial<ReportEntry>) => Promise<void>;
  deleteReport: (id: string) => Promise<void>;
  addBibleStudent: (student: Omit<BibleStudent, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  deleteBibleStudent: (id: string) => Promise<void>;
  isInitialized: boolean;
  isMonthLocked: (dateStr: string) => boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [reports, setReports] = useState<ReportEntry[]>([]);
  const [bibleStudents, setBibleStudents] = useState<BibleStudent[]>([]);
  const [isInitialized, setIsInitialized] = useState(false);
  const [sentMonths, setSentMonths] = useState<string[]>([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setFbUser(firebaseUser);
      if (firebaseUser) {
        // Fetch profile
        const userRef = doc(db, 'users', firebaseUser.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          setUser(userSnap.data() as UserProfile);
        } else {
          // Initialize profile if not exists
          const initialProfile: UserProfile = { 
            name: '', 
            role: 'baptised', 
            overseerName: '',
            overseerEmail: '',
            congregationSchedule: [],
            preferredDays: [],
            notificationsEnabled: false,
            emailRemindersEnabled: false
          };
          await setDoc(userRef, initialProfile);
          setUser(initialProfile);
        }

        // Fetch reports
        const reportsQuery = query(
          collection(db, 'reports'),
          where('userId', '==', firebaseUser.uid),
          orderBy('date', 'desc')
        );

        const unsubReports = onSnapshot(reportsQuery, 
          (snapshot) => {
            const reportsData = snapshot.docs.map(doc => ({
              id: doc.id,
              ...doc.data()
            } as ReportEntry));
            setReports(reportsData);
          },
          (err) => console.error("Reports listener error:", err)
        );

        // Fetch Bible Students
        const studentsQuery = query(
          collection(db, 'bible_students'),
          where('userId', '==', firebaseUser.uid),
          orderBy('name', 'asc')
        );

        const unsubStudents = onSnapshot(studentsQuery, 
          (snapshot) => {
            const studentsData = snapshot.docs.map(doc => ({
              id: doc.id,
              ...doc.data()
            } as BibleStudent));
            setBibleStudents(studentsData);
          },
          (err) => console.error("Students listener error:", err)
        );

        // Fetch sent months
        const sentQuery = query(
          collection(db, 'sent_reports'),
          where('userId', '==', firebaseUser.uid)
        );
        const unsubSent = onSnapshot(sentQuery, (snapshot) => {
          setSentMonths(snapshot.docs.map(doc => doc.id));
        });

        setIsInitialized(true);
        return () => {
          unsubReports();
          unsubStudents();
          unsubSent();
        };
      } else {
        setUser(null);
        setReports([]);
        setBibleStudents([]);
        setSentMonths([]);
        setIsInitialized(true);
      }
    });

    return () => unsubscribe();
  }, []);

  // ... (keep checkAutomatedSending logic)

  const addBibleStudent = async (student: Omit<BibleStudent, 'id' | 'userId' | 'createdAt'>) => {
    if (!fbUser) return;
    await addDoc(collection(db, 'bible_students'), {
      ...student,
      userId: fbUser.uid,
      createdAt: serverTimestamp()
    });
  };

  const deleteBibleStudent = async (id: string) => {
    if (!fbUser) return;
    await deleteDoc(doc(db, 'bible_students', id));
  };

  // Automatic sending logic: Check if previous month reports exist and haven't been sent
  useEffect(() => {
    if (fbUser && reports.length > 0 && isInitialized) {
      const checkAutomatedSending = async () => {
        const now = new Date();
        const currentMonthStr = now.toISOString().slice(0, 7);
        
        // Find all months in reports
        const allMonths = Array.from(new Set(reports.map(r => r.date.slice(0, 7))));
        
        for (const month of allMonths) {
          // If it's a past month and hasn't been sent yet
          if (month < currentMonthStr && !sentMonths.includes(month)) {
            console.log(`Automatically finalizing report for ${month}...`);
            await finalizeMonth(month);
          }
        }
      };

      checkAutomatedSending();
    }
  }, [fbUser, reports, sentMonths, isInitialized]);

  const finalizeMonth = async (month: string) => {
    if (!fbUser) return;
    
    const monthReports = reports.filter(r => r.date.startsWith(month));
    if (monthReports.length === 0) return;

    const totals = monthReports.reduce((acc, curr) => ({
      hours: acc.hours + curr.hours,
      returnVisits: acc.returnVisits + curr.returnVisits,
      bibleStudies: Math.max(acc.bibleStudies, curr.bibleStudies),
      publications: acc.publications + curr.publications,
      attendance: acc.attendance || curr.attendance
    }), { hours: 0, returnVisits: 0, bibleStudies: 0, publications: 0, attendance: false });

    // Mark as sent in Firestore
    await setDoc(doc(db, 'sent_reports', month), {
      userId: fbUser.uid,
      month,
      totals,
      sentAt: serverTimestamp(),
      overseerEmail: user?.overseerEmail || ''
    });
    
    // In a real app, you would trigger a Cloud Function or an API call here to actually send the email.
    console.log(`Report for ${month} sent to ${user?.overseerEmail}`);
  };

  const updateUser = async (profile: Partial<UserProfile>) => {
    if (!fbUser) return;
    const userRef = doc(db, 'users', fbUser.uid);
    await updateDoc(userRef, profile);
    setUser(prev => prev ? { ...prev, ...profile } : null);
  };

  const addReport = async (report: Omit<ReportEntry, 'id' | 'userId' | 'createdAt'>) => {
    if (!fbUser) return;
    
    // Check for existing entry for this day
    const existing = reports.find(r => r.date === report.date);
    if (existing) {
      throw new Error('A report already exists for this date. Please edit the existing one.');
    }

    if (isMonthLocked(report.date)) {
      throw new Error('Reports for past months cannot be modified once they are sent.');
    }

    await addDoc(collection(db, 'reports'), {
      ...report,
      userId: fbUser.uid,
      createdAt: serverTimestamp()
    });
  };

  const updateReport = async (id: string, report: Partial<ReportEntry>) => {
    if (!fbUser) return;
    const reportRef = doc(db, 'reports', id);
    const snap = await getDoc(reportRef);
    if (snap.exists() && isMonthLocked(snap.data().date)) {
      throw new Error('Reports for past months cannot be modified once they are sent.');
    }
    await updateDoc(reportRef, report);
  };

  const deleteReport = async (id: string) => {
    if (!fbUser) return;
    const reportRef = doc(db, 'reports', id);
    const snap = await getDoc(reportRef);
    if (snap.exists() && isMonthLocked(snap.data().date)) {
      throw new Error('Reports for past months cannot be deleted once they are sent.');
    }
    await deleteDoc(reportRef);
  };

  const isMonthLocked = (dateStr: string) => {
    const month = dateStr.slice(0, 7);
    const currentMonth = new Date().toISOString().slice(0, 7);
    // Lock if it's a past month (automated sending happens when month changes)
    return month < currentMonth;
  };

  return (
    <AppContext.Provider
      value={{
        user,
        fbUser,
        reports,
        bibleStudents,
        updateUser,
        addReport,
        updateReport,
        deleteReport,
        addBibleStudent,
        deleteBibleStudent,
        isInitialized,
        isMonthLocked
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
