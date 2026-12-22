export type Role = 'baptised' | 'auxiliary' | 'regular' | 'special';

export interface ReportEntry {
  id: string;
  userId: string;
  /** "YYYY-MM-DD" */
  date: string;
  attendance: boolean;
  hours: number;
  returnVisits: number;
  bibleStudies: number;
  publications: number;
  attendanceCount?: number;
  attendanceDates?: string;
  /** studentId → number of studies with that student that day. */
  studentStudyCounts?: Record<string, number>;
  createdAt: any;
}

export interface UserProfile {
  name: string;
  role: Role;
  overseerName: string;
  overseerEmail: string;
  /** Optional WhatsApp number for sending the report. */
  overseerPhone?: string;
  congregationSchedule: { day: string; startTime: string }[];
  preferredDays: string[];
  email?: string;
}

export type MaterialType = 'book' | 'brochure' | 'bible' | 'magazine' | 'tract' | 'video' | 'other';

/** One Bible study with a student: what was studied, and where you started and stopped. */
export interface StudySession {
  id: string;
  /** "YYYY-MM-DD" */
  date: string;
  materialType: MaterialType;
  materialTitle: string;
  /** "Lesson", "Chapter", "Page"… */
  unit: string;
  start: string;
  stop: string;
  notes?: string;
  /** The daily log this study was recorded with, if any. */
  reportId?: string;
  /** ms since epoch (serverTimestamp isn't allowed inside arrays). */
  createdAt: number;
}

export interface BibleStudent {
  id: string;
  userId: string;
  name: string;
  meetingDays: string[];
  phoneNumber?: string;
  isWhatsApp?: boolean;
  /** Study history, kept on the student's own document. */
  sessions?: StudySession[];
  createdAt: any;
}

/** One visit to a return visit: when, and what you talked about. */
export interface Visit {
  id: string;
  /** "YYYY-MM-DD" */
  date: string;
  notes?: string;
  /** The daily log this visit was counted on, if any. */
  reportId?: string;
  /** ms since epoch (serverTimestamp isn't allowed inside arrays). */
  createdAt: number;
}

/**
 * Someone you're calling back on. Each has a period: the next visit is due that many days after the last
 * one (or after you first met). When they start studying, `studentId` points at their Bible student and
 * they leave the return visit list.
 */
export interface ReturnVisit {
  id: string;
  userId: string;
  name: string;
  /** "YYYY-MM-DD": the day you first met them. */
  metOn: string;
  /** Days between visits. */
  intervalDays: number;
  address?: string;
  phoneNumber?: string;
  isWhatsApp?: boolean;
  notes?: string;
  visits?: Visit[];
  studentId?: string;
  createdAt: any;
}

export type SentVia = 'email' | 'whatsapp' | 'copy' | 'pdf' | 'manual' | 'auto';

export interface MonthTotals {
  hours: number;
  returnVisits: number;
  bibleStudies: number;
  publications: number;
  attendance: boolean;
  attendanceCount: number;
  studentStudyCounts: Record<string, number>;
}

export interface SentReport {
  id: string;
  userId: string;
  /** "YYYY-MM" */
  month: string;
  totals: Partial<MonthTotals>;
  sentAt?: any;
  overseerEmail?: string;
  sentVia?: SentVia;
}
