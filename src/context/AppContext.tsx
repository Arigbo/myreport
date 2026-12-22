"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import {
  doc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  deleteDoc,
  orderBy,
  runTransaction,
  serverTimestamp,
  type Unsubscribe,
} from "firebase/firestore";
import type {
  BibleStudent,
  MonthTotals,
  ReportEntry,
  SentReport,
  SentVia,
  StudySession,
  UserProfile,
} from "@/lib/types";
import { newSessionId } from "@/lib/study";
import { dropDeletedStudents } from "@/lib/reportTotals";
import { decryptReport, decryptTotals, encryptReportFields, encryptTotals } from "@/lib/encryption";

export type {
  Role,
  ReportEntry,
  UserProfile,
  BibleStudent,
  StudySession,
  SentReport,
  MonthTotals,
} from "@/lib/types";

/** What a study session needs before it is saved; ids and timestamps are filled in. */
export type StudyDraft = Omit<StudySession, "id" | "createdAt" | "reportId"> & { id?: string };

export type LogResult = "created" | "updated" | "locked";

interface AppContextType {
  user: UserProfile | null;
  fbUser: FirebaseUser | null;
  reports: ReportEntry[];
  bibleStudents: BibleStudent[];
  sentReports: SentReport[];
  sentMonths: string[];
  /** Sign-in state and profile are known. */
  isInitialized: boolean;
  /** Logs and students have both arrived (until then, lists are empty because they're loading). */
  reportsLoaded: boolean;
  studentsLoaded: boolean;
  updateUser: (profile: Partial<UserProfile>) => Promise<void>;
  addReport: (report: Omit<ReportEntry, "id" | "userId" | "createdAt">) => Promise<ReportEntry>;
  updateReport: (id: string, report: Partial<ReportEntry>) => Promise<void>;
  deleteReport: (id: string) => Promise<void>;
  addBibleStudent: (student: Omit<BibleStudent, "id" | "userId" | "createdAt">) => Promise<string | null>;
  updateBibleStudent: (id: string, changes: Partial<Omit<BibleStudent, "id" | "userId">>) => Promise<void>;
  deleteBibleStudent: (id: string) => Promise<void>;
  /** Records a study from the student's page and adds it to that day's log (creating one if needed). */
  recordStudy: (studentId: string, draft: StudyDraft) => Promise<LogResult>;
  /** Edits a study's details (not its date). */
  updateStudySession: (studentId: string, session: StudySession) => Promise<void>;
  /** Removes a study, and takes the student off that day's log if nothing else links them to it. */
  deleteStudySession: (studentId: string, sessionId: string) => Promise<void>;
  /** Keeps a daily log's study sessions in line with the students selected on it. */
  syncLogSessions: (reportId: string, date: string, drafts: Record<string, StudyDraft | null>) => Promise<void>;
  isMonthLocked: (dateStr: string) => boolean;
  markMonthSent: (month: string, totals: MonthTotals, via: SentVia) => Promise<void>;
  reopenMonth: (month: string) => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const emptyProfile = (email: string): UserProfile => ({
  name: "",
  role: "baptised",
  overseerName: "",
  overseerEmail: "",
  overseerPhone: "",
  congregationSchedule: [],
  preferredDays: [],
  email,
});

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  /** Logs as stored (decrypted, but not yet cleaned of deleted students). */
  const [rawReports, setRawReports] = useState<ReportEntry[]>([]);
  const [bibleStudents, setBibleStudents] = useState<BibleStudent[]>([]);
  const [sentReports, setSentReports] = useState<SentReport[]>([]);
  const [isInitialized, setIsInitialized] = useState(false);
  const [reportsLoaded, setReportsLoaded] = useState(false);
  const [studentsLoaded, setStudentsLoaded] = useState(false);
  /** The student list really loaded (not just failed), so it can be trusted to say who was deleted. */
  const [studentsOk, setStudentsOk] = useState(false);
  const listeners = useRef<Unsubscribe[]>([]);

  // Latest state for the async helpers below.
  const studentsRef = useRef(bibleStudents);
  /**
   * Logs as the app shows them: students who have since been deleted are left out, so they don't show up as
   * unnamed entries or count towards Bible studies. (Reports already sent keep the totals that were sent.)
   */
  const reports = useMemo(() => {
    if (!studentsLoaded || !studentsOk) return rawReports;
    const known = new Set(bibleStudents.map((s) => s.id));
    return rawReports.map((r) => {
      const cleaned = dropDeletedStudents(r.studentStudyCounts, known);
      return cleaned ? { ...r, studentStudyCounts: cleaned.counts, bibleStudies: cleaned.studied } : r;
    });
  }, [rawReports, bibleStudents, studentsLoaded, studentsOk]);

  const reportsRef = useRef(reports);
  const rawReportsRef = useRef(rawReports);
  studentsRef.current = bibleStudents;
  reportsRef.current = reports;
  rawReportsRef.current = rawReports;

  useEffect(() => {
    const stopListening = () => {
      listeners.current.forEach((unsub) => unsub());
      listeners.current = [];
    };

    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      stopListening();
      setFbUser(firebaseUser);
      setRawReports([]);
      setBibleStudents([]);
      setSentReports([]);
      setReportsLoaded(false);
      setStudentsLoaded(false);
      setStudentsOk(false);

      if (!firebaseUser) {
        setUser(null);
        setIsInitialized(true);
        return;
      }

      setIsInitialized(false);
      const uid = firebaseUser.uid;
      const userRef = doc(db, "users", uid);

      // Profile: live, so a profile written by the sign-up page (or another device) shows up at once.
      listeners.current.push(
        onSnapshot(
          userRef,
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as UserProfile;
              setUser({ ...emptyProfile(firebaseUser.email || ""), ...data });
              setIsInitialized(true);
              if (firebaseUser.email && data.email !== firebaseUser.email) {
                updateDoc(userRef, { email: firebaseUser.email }).catch(() => {});
              }
            } else {
              // Create a starter profile, unless sign-up gets there first.
              runTransaction(db, async (tx) => {
                const current = await tx.get(userRef);
                if (!current.exists()) tx.set(userRef, emptyProfile(firebaseUser.email || ""));
              }).catch((err) => {
                console.error("Could not create profile:", err);
                setUser(emptyProfile(firebaseUser.email || ""));
                setIsInitialized(true);
              });
            }
          },
          (err) => {
            console.error("Profile listener error:", err);
            setUser(emptyProfile(firebaseUser.email || ""));
            setIsInitialized(true);
          },
        ),
      );

      listeners.current.push(
        onSnapshot(
          query(collection(db, "reports"), where("userId", "==", uid), orderBy("date", "desc")),
          (snapshot) => {
            setRawReports(snapshot.docs.map((d) => decryptReport({ id: d.id, ...d.data() }, uid)));
            setReportsLoaded(true);
          },
          (err) => {
            console.error("Reports listener error:", err);
            setReportsLoaded(true);
          },
        ),
      );

      listeners.current.push(
        onSnapshot(
          query(collection(db, "bible_students"), where("userId", "==", uid), orderBy("name", "asc")),
          (snapshot) => {
            setBibleStudents(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as BibleStudent));
            setStudentsOk(true);
            setStudentsLoaded(true);
          },
          (err) => {
            console.error("Students listener error:", err);
            setStudentsLoaded(true);
          },
        ),
      );

      listeners.current.push(
        onSnapshot(
          query(collection(db, "sent_reports"), where("userId", "==", uid)),
          (snapshot) => {
            setSentReports(
              snapshot.docs
                .map((d) => {
                  const data = d.data();
                  return { id: d.id, ...data, totals: decryptTotals(data.totals, uid) } as SentReport;
                })
                .filter((r) => !!r.month)
                .sort((a, b) => b.month.localeCompare(a.month)),
            );
          },
          (err) => console.error("Sent reports listener error:", err),
        ),
      );
    });

    return () => {
      unsubscribeAuth();
      stopListening();
    };
  }, []);

  const sentMonths = sentReports.map((r) => r.month);

  const isMonthLocked = useCallback(
    (dateStr: string) => sentMonths.includes(dateStr.slice(0, 7)),
    [sentMonths],
  );

  const requireUser = () => {
    if (!fbUser) throw new Error("You must be signed in.");
    return fbUser;
  };

  const updateUser = async (profile: Partial<UserProfile>) => {
    const u = requireUser();
    const clean = Object.fromEntries(Object.entries(profile).filter(([, v]) => v !== undefined));
    await setDoc(doc(db, "users", u.uid), clean, { merge: true });
    setUser((prev) => (prev ? { ...prev, ...clean } : prev));
  };

  // ── Daily logs ────────────────────────────────────────────────────────────

  /** Every change to a stored log goes through here, so its numbers are always written encrypted. */
  const writeLog = (id: string, changes: Partial<ReportEntry>) =>
    updateDoc(doc(db, "reports", id), encryptReportFields(changes, requireUser().uid));

  const addReport = async (report: Omit<ReportEntry, "id" | "userId" | "createdAt">) => {
    const u = requireUser();
    if (reportsRef.current.some((r) => r.date === report.date)) {
      throw new Error("A report already exists for this date. Please edit the existing one.");
    }
    if (isMonthLocked(report.date)) {
      throw new Error("This month's report has already been sent, so it can't be changed.");
    }
    try {
      const ref = await addDoc(collection(db, "reports"), {
        ...encryptReportFields(report, u.uid),
        userId: u.uid,
        createdAt: serverTimestamp(),
      });
      return { id: ref.id, userId: u.uid, createdAt: null, ...report } as ReportEntry;
    } catch (err) {
      throw new Error(`Failed to save report: ${(err as Error).message}`);
    }
  };

  const updateReport = async (id: string, report: Partial<ReportEntry>) => {
    requireUser();
    const existing = reportsRef.current.find((r) => r.id === id);
    if (existing && isMonthLocked(existing.date)) {
      throw new Error("This month's report has already been sent, so it can't be changed.");
    }
    await writeLog(id, report);
  };

  const deleteReport = async (id: string) => {
    requireUser();
    const existing = reportsRef.current.find((r) => r.id === id);
    if (existing && isMonthLocked(existing.date)) {
      throw new Error("This month's report has already been sent, so it can't be deleted.");
    }
    await deleteDoc(doc(db, "reports", id));
    // Studies recorded with this log stay in the students' history, just no longer linked to it.
    await Promise.all(
      studentsRef.current
        .filter((s) => s.sessions?.some((x) => x.reportId === id))
        .map((s) =>
          writeSessions(
            s.id,
            (s.sessions || []).map((x) => (x.reportId === id ? { ...x, reportId: undefined } : x)),
          ),
        ),
    );
  };

  // ── Bible students ────────────────────────────────────────────────────────

  const addBibleStudent = async (student: Omit<BibleStudent, "id" | "userId" | "createdAt">) => {
    const u = requireUser();
    const ref = await addDoc(collection(db, "bible_students"), {
      sessions: [],
      ...student,
      userId: u.uid,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  };

  const updateBibleStudent = async (id: string, changes: Partial<Omit<BibleStudent, "id" | "userId">>) => {
    requireUser();
    await updateDoc(doc(db, "bible_students", id), changes);
  };

  /** Deletes a student and takes them off the daily logs of months that haven't been sent. */
  const deleteBibleStudent = async (id: string) => {
    requireUser();
    await deleteDoc(doc(db, "bible_students", id));
    await Promise.all(
      rawReportsRef.current
        .filter((r) => r.studentStudyCounts && id in r.studentStudyCounts && !isMonthLocked(r.date))
        .map((r) => {
          const counts = { ...r.studentStudyCounts };
          delete counts[id];
          return writeLog(r.id, {
            studentStudyCounts: counts,
            bibleStudies: Object.keys(counts).filter((k) => counts[k] > 0).length,
          });
        }),
    );
  };

  const writeSessions = (studentId: string, sessions: StudySession[]) =>
    updateDoc(doc(db, "bible_students", studentId), {
      // Firestore rejects undefined values, so drop empty optional fields.
      sessions: sessions.map((s) => Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined))),
    });

  const sessionsOf = (studentId: string) => studentsRef.current.find((s) => s.id === studentId)?.sessions || [];

  const toSession = (draft: StudyDraft, reportId?: string): StudySession => ({
    id: draft.id || newSessionId(),
    date: draft.date,
    materialType: draft.materialType,
    materialTitle: draft.materialTitle.trim(),
    unit: draft.unit,
    start: draft.start.trim(),
    stop: draft.stop.trim(),
    notes: draft.notes?.trim() || undefined,
    reportId,
    createdAt: Date.now(),
  });

  /** Adds a student to the daily log for `date`, creating the log if there isn't one. */
  const addStudentToLog = async (studentId: string, date: string): Promise<{ result: LogResult; reportId?: string }> => {
    if (isMonthLocked(date)) return { result: "locked" };
    const log = reportsRef.current.find((r) => r.date === date);
    if (log) {
      const counts = { ...(log.studentStudyCounts || {}), [studentId]: Math.max(1, log.studentStudyCounts?.[studentId] || 0) };
      await writeLog(log.id, {
        studentStudyCounts: counts,
        bibleStudies: Object.keys(counts).length,
        attendance: true,
        attendanceCount: 1,
      });
      return { result: "updated", reportId: log.id };
    }
    const created = await addReport({
      date,
      attendance: true,
      attendanceCount: 1,
      hours: 0,
      returnVisits: 0,
      bibleStudies: 1,
      publications: 0,
      studentStudyCounts: { [studentId]: 1 },
    });
    return { result: "created", reportId: created.id };
  };

  const recordStudy = async (studentId: string, draft: StudyDraft) => {
    requireUser();
    const { result, reportId } = await addStudentToLog(studentId, draft.date);
    await writeSessions(studentId, [...sessionsOf(studentId), toSession(draft, reportId)]);
    return result;
  };

  const updateStudySession = async (studentId: string, session: StudySession) => {
    requireUser();
    await writeSessions(
      studentId,
      sessionsOf(studentId).map((s) => (s.id === session.id ? { ...s, ...session, createdAt: s.createdAt } : s)),
    );
  };

  const deleteStudySession = async (studentId: string, sessionId: string) => {
    requireUser();
    const all = sessionsOf(studentId);
    const target = all.find((s) => s.id === sessionId);
    const remaining = all.filter((s) => s.id !== sessionId);
    await writeSessions(studentId, remaining);

    // Take the student off the linked log, unless another study still ties them to it.
    const log = target?.reportId ? reportsRef.current.find((r) => r.id === target.reportId) : undefined;
    if (log && !isMonthLocked(log.date) && !remaining.some((s) => s.reportId === log.id) && log.studentStudyCounts?.[studentId]) {
      const counts = { ...log.studentStudyCounts };
      delete counts[studentId];
      await writeLog(log.id, { studentStudyCounts: counts, bibleStudies: Object.keys(counts).length });
    }
  };

  const syncLogSessions = async (reportId: string, date: string, drafts: Record<string, StudyDraft | null>) => {
    requireUser();
    const touched = new Set([
      ...Object.keys(drafts),
      ...studentsRef.current.filter((s) => s.sessions?.some((x) => x.reportId === reportId)).map((s) => s.id),
    ]);
    await Promise.all(
      Array.from(touched).map(async (studentId) => {
        const all = sessionsOf(studentId);
        const linked = all.filter((s) => s.reportId === reportId);
        const others = all.filter((s) => s.reportId !== reportId);
        if (!(studentId in drafts)) {
          // Deselected: drop the study that was recorded with this log.
          if (linked.length) await writeSessions(studentId, others);
          return;
        }
        const draft = drafts[studentId];
        if (!draft) return; // Selected before study details were tracked; leave as is.
        const existing = linked.find((s) => s.id === draft.id) || linked[0];
        const session = { ...toSession({ ...draft, date }, reportId), id: existing?.id || newSessionId(), createdAt: existing?.createdAt || Date.now() };
        await writeSessions(studentId, [...others, session]);
      }),
    );
  };

  // ── Monthly reports ───────────────────────────────────────────────────────

  const markMonthSent = async (month: string, totals: MonthTotals, via: SentVia) => {
    const u = requireUser();
    try {
      await setDoc(doc(db, "sent_reports", `${u.uid}_${month}`), {
        userId: u.uid,
        month,
        totals: encryptTotals(totals, u.uid),
        overseerEmail: user?.overseerEmail || "",
        sentVia: via,
        status: "sent",
        sentAt: serverTimestamp(),
      });
    } catch (err) {
      throw new Error(`Failed to save report: ${(err as Error).message}`);
    }
  };

  const reopenMonth = async (month: string) => {
    requireUser();
    const docs = sentReports.filter((r) => r.month === month);
    await Promise.all(docs.map((r) => deleteDoc(doc(db, "sent_reports", r.id))));
  };

  return (
    <AppContext.Provider
      value={{
        user,
        fbUser,
        reports,
        bibleStudents,
        sentReports,
        sentMonths,
        isInitialized,
        reportsLoaded: reportsLoaded && studentsLoaded,
        studentsLoaded,
        updateUser,
        addReport,
        updateReport,
        deleteReport,
        addBibleStudent,
        updateBibleStudent,
        deleteBibleStudent,
        recordStudy,
        updateStudySession,
        deleteStudySession,
        syncLogSessions,
        isMonthLocked,
        markMonthSent,
        reopenMonth,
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
