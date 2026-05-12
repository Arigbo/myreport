"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import {
  doc,
  getDoc,
  getDocs,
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
  Timestamp,
} from "firebase/firestore";

export type Role = "baptised" | "auxiliary" | "regular" | "special";

export interface ReportEntry {
  id: string;
  userId: string;
  date: string;
  attendance: boolean;
  hours: number;
  returnVisits: number;
  bibleStudies: number;
  publications: number;
  attendanceCount?: number;
  attendanceDates?: string;
  studentStudyCounts?: Record<string, number>;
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
  email?: string;
}

export interface BibleStudent {
  id: string;
  userId: string;
  name: string;
  meetingDays: string[];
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
  addReport: (
    report: Omit<ReportEntry, "id" | "userId" | "createdAt">,
  ) => Promise<ReportEntry | null>;
  updateReport: (id: string, report: Partial<ReportEntry>) => Promise<void>;
  deleteReport: (id: string) => Promise<void>;
  addBibleStudent: (
    student: Omit<BibleStudent, "id" | "userId" | "createdAt">,
  ) => Promise<void>;
  deleteBibleStudent: (id: string) => Promise<void>;
  isInitialized: boolean;
  isMonthLocked: (dateStr: string) => boolean;
  finalizeMonth: (
    month: string,
    newlyAddedReport?: ReportEntry,
  ) => Promise<void>;
  finalizeMonthWithTotals: (month: string, totals: any) => Promise<void>;
  sentMonths: string[];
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
        const userRef = doc(db, "users", firebaseUser.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const data = userSnap.data() as UserProfile;
          setUser(data);
          if (firebaseUser.email && data.email !== firebaseUser.email) {
            updateDoc(userRef, { email: firebaseUser.email }).catch(() => {});
          }
        } else {
          // Initialize profile if not exists
          const initialProfile: UserProfile = {
            name: "",
            role: "baptised",
            overseerName: "",
            overseerEmail: "",
            congregationSchedule: [],
            preferredDays: [],
            notificationsEnabled: false,
            emailRemindersEnabled: false,
            email: firebaseUser.email || "",
          };
          await setDoc(userRef, initialProfile);
          setUser(initialProfile);
        }

        // Fetch reports
        const reportsQuery = query(
          collection(db, "reports"),
          where("userId", "==", firebaseUser.uid),
          orderBy("date", "desc"),
        );

        const unsubReports = onSnapshot(
          reportsQuery,
          (snapshot) => {
            const reportsData = snapshot.docs.map(
              (doc) =>
                ({
                  id: doc.id,
                  ...doc.data(),
                }) as ReportEntry,
            );
            setReports(reportsData);
          },
          (err) => console.error("Reports listener error:", err),
        );

        // Fetch Bible Students
        const studentsQuery = query(
          collection(db, "bible_students"),
          where("userId", "==", firebaseUser.uid),
          orderBy("name", "asc"),
        );

        const unsubStudents = onSnapshot(
          studentsQuery,
          (snapshot) => {
            const studentsData = snapshot.docs.map(
              (doc) =>
                ({
                  id: doc.id,
                  ...doc.data(),
                }) as BibleStudent,
            );
            setBibleStudents(studentsData);
          },
          (err) => console.error("Students listener error:", err),
        );

        // Fetch sent months — read the 'month' field, not the doc ID
        const sentQuery = query(
          collection(db, "sent_reports"),
          where("userId", "==", firebaseUser.uid),
        );
        const unsubSent = onSnapshot(sentQuery, (snapshot) => {
          const months = snapshot.docs
            .map((d) => d.data().month as string)
            .filter(Boolean);
          setSentMonths(months);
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

  const addBibleStudent = async (
    student: Omit<BibleStudent, "id" | "userId" | "createdAt">,
  ) => {
    if (!fbUser) return;
    await addDoc(collection(db, "bible_students"), {
      ...student,
      userId: fbUser.uid,
      createdAt: serverTimestamp(),
    });
  };

  const deleteBibleStudent = async (id: string) => {
    if (!fbUser) return;
    await deleteDoc(doc(db, "bible_students", id));
  };

  // Note: Automatic finalization of past months is handled by the Cloud Function
  // (autoFinalizeMonthlyReports) which runs on the 1st of each month.
  // The client side only finalizes when the user explicitly confirms on the preview page.

  const finalizeMonth = async (
    month: string,
    newlyAddedReport?: ReportEntry,
  ) => {
    if (!fbUser) return;

    console.log(`Finalizing month: ${month}`);

    // Fetch user reports
    const reportsRef = collection(db, "reports");
    const q = query(reportsRef, where("userId", "==", fbUser.uid));
    const snap = await getDocs(q);

    let monthReports = snap.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }) as ReportEntry)
      .filter((r) => r.date.startsWith(month));

    // Ensure the report we just added is included, even if Firestore index is lagging
    if (newlyAddedReport && newlyAddedReport.date.startsWith(month)) {
      if (!monthReports.some((r) => r.id === newlyAddedReport.id)) {
        monthReports.push(newlyAddedReport);
      }
    }

    if (monthReports.length === 0) {
      console.warn("No reports found for month:", month);
      return;
    }

    const totals = monthReports.reduce(
      (acc, curr) => {
        const mergedStudyCounts = { ...acc.studentStudyCounts };
        if (curr.studentStudyCounts) {
          Object.entries(curr.studentStudyCounts).forEach(
            ([studentId, count]) => {
              mergedStudyCounts[studentId] =
                (mergedStudyCounts[studentId] || 0) + count;
            },
          );
        }

        return {
          hours: acc.hours + curr.hours,
          returnVisits: acc.returnVisits + curr.returnVisits,
          bibleStudies: Math.max(acc.bibleStudies, curr.bibleStudies),
          publications: acc.publications + curr.publications,
          attendance: acc.attendance || curr.attendance,
          attendanceCount:
            acc.attendanceCount +
            (curr.attendanceCount || (curr.attendance ? 1 : 0)),
          studentStudyCounts: mergedStudyCounts,
        };
      },
      {
        hours: 0,
        returnVisits: 0,
        bibleStudies: 0,
        publications: 0,
        attendance: false,
        attendanceCount: 0,
        studentStudyCounts: {} as Record<string, number>,
      },
    );

    // Mark as sent in Firestore
    await setDoc(doc(db, "sent_reports", month), {
      userId: fbUser.uid,
      month,
      totals,
      sentAt: serverTimestamp(),
      overseerEmail: user?.overseerEmail || "",
    });

    // In a real app, you would trigger a Cloud Function or an API call here to actually send the email.
    console.log(`Report for ${month} sent to ${user?.overseerEmail}`);
  };

  const finalizeMonthWithTotals = async (month: string, totals: any) => {
    if (!fbUser) throw new Error("You must be signed in to finalize reports.");

    // Re-fetch the latest user profile to get overseerEmail (in case it was just saved)
    let overseerEmail = user?.overseerEmail || "";
    let userFirestoreEmail = "";
    try {
      const freshUserSnap = await getDoc(doc(db, "users", fbUser.uid));
      if (freshUserSnap.exists()) {
        const freshData = freshUserSnap.data();
        overseerEmail = freshData.overseerEmail || overseerEmail;
        userFirestoreEmail = freshData.email || "";
      }
    } catch (fetchErr) {
      console.warn("Could not re-fetch user profile:", fetchErr);
    }

    // Use Firebase Auth email as the most reliable source for the user's address
    const userEmail = fbUser.email || userFirestoreEmail;

    console.log(
      `Finalizing ${month} — overseer: ${overseerEmail}, user: ${userEmail}`,
    );

    try {
      // Document ID: userId_month (e.g. "abc123_2026-03") — unique per user+month
      const docId = `${fbUser.uid}_${month}`;
      await setDoc(doc(db, "sent_reports", docId), {
        userId: fbUser.uid,
        month,
        totals,
        overseerEmail,
        userEmail, // stored so Cloud Function can send confirmation without extra lookup
        status: "sent",
        sentAt: serverTimestamp(),
      });

      console.log(`sent_reports/${docId} written successfully.`);
      setSentMonths((prev) => (prev.includes(month) ? prev : [...prev, month]));
    } catch (err: any) {
      console.error(
        "Firestore write to sent_reports failed:",
        err.code,
        err.message,
      );
      throw new Error(`Failed to save report: ${err.message}`);
    }
  };

  const updateUser = async (profile: Partial<UserProfile>) => {
    if (!fbUser) return;
    const userRef = doc(db, "users", fbUser.uid);
    await updateDoc(userRef, profile);
    setUser((prev) => (prev ? { ...prev, ...profile } : null));
  };

  const addReport = async (
    report: Omit<ReportEntry, "id" | "userId" | "createdAt">,
  ) => {
    if (!fbUser) {
      console.error("addReport failed: No authenticated user.");
      throw new Error("You must be signed in to save reports.");
    }

    console.log("Attempting to save report for date:", report.date);

    // Check for existing entry for this day
    const existing = reports.find((r) => r.date === report.date);
    if (existing) {
      throw new Error(
        "A report already exists for this date. Please edit the existing one.",
      );
    }

    if (isMonthLocked(report.date)) {
      throw new Error(
        "This month has already been finalized and sent to your overseer. It cannot be modified.",
      );
    }

    try {
      const docRef = await addDoc(collection(db, "reports"), {
        ...report,
        userId: fbUser.uid,
        createdAt: serverTimestamp(),
      });

      console.log("Report saved successfully with ID:", docRef.id);

      return {
        id: docRef.id,
        userId: fbUser.uid,
        ...report,
      } as ReportEntry;
    } catch (err: any) {
      console.error("Firestore addDoc error:", err);
      throw new Error(`Failed to save report to database: ${err.message}`);
    }
  };

  const updateReport = async (id: string, report: Partial<ReportEntry>) => {
    if (!fbUser) return;
    const reportRef = doc(db, "reports", id);
    const snap = await getDoc(reportRef);
    if (snap.exists() && isMonthLocked(snap.data().date)) {
      throw new Error(
        "Reports for past months cannot be modified once they are sent.",
      );
    }
    await updateDoc(reportRef, report);
  };

  const deleteReport = async (id: string) => {
    if (!fbUser) return;
    const reportRef = doc(db, "reports", id);
    const snap = await getDoc(reportRef);
    if (snap.exists() && isMonthLocked(snap.data().date)) {
      throw new Error(
        "Reports for past months cannot be deleted once they are sent.",
      );
    }
    await deleteDoc(reportRef);
  };

  const isMonthLocked = (dateStr: string) => {
    const month = dateStr.slice(0, 7);
    return sentMonths.includes(month);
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
        isMonthLocked,
        finalizeMonth,
        finalizeMonthWithTotals,
        sentMonths,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
}
