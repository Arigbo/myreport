import type { ReturnVisit, Visit } from './types';
import { formatDate, parseDateStr, toDateStr, todayStr } from './dates';

/** Periods offered when adding a return visit or recording a visit. Any number of days can be typed too. */
export const PERIODS = [
  { days: 3, label: '3 days' },
  { days: 7, label: '1 week' },
  { days: 14, label: '2 weeks' },
  { days: 30, label: '1 month' },
];

export const MAX_INTERVAL_DAYS = 365;

/** "every week", "every 10 days". */
export function periodLabel(days: number): string {
  if (days === 1) return 'every day';
  if (days === 7) return 'every week';
  if (days % 7 === 0 && days <= 56) return `every ${days / 7} weeks`;
  if (days === 30) return 'every month';
  return `every ${days} days`;
}

export function addDays(date: string, days: number): string {
  const d = parseDateStr(date);
  d.setDate(d.getDate() + days);
  return toDateStr(d);
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseDateStr(to).getTime() - parseDateStr(from).getTime()) / 86_400_000);
}

/** Newest first: by visit date, then by when it was recorded. */
export function sortVisits(visits: Visit[] = []): Visit[] {
  return [...visits].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

/** The last time you saw them: their latest visit, or the day you met. */
export function lastSeen(rv: Pick<ReturnVisit, 'metOn' | 'visits'>): string {
  return (rv.visits || []).reduce((latest, v) => (v.date > latest ? v.date : latest), rv.metOn);
}

export type DueKind = 'overdue' | 'today' | 'soon' | 'later';

export interface DueStatus {
  kind: DueKind;
  /** "YYYY-MM-DD" the next visit is due. */
  due: string;
  /** Days until it's due; negative when overdue. */
  days: number;
  text: string;
}

/** When the next visit is due, and how urgent it is. "Soon" is within two days. */
export function dueStatus(rv: Pick<ReturnVisit, 'metOn' | 'visits' | 'intervalDays'>, today = todayStr()): DueStatus {
  const due = addDays(lastSeen(rv), rv.intervalDays);
  const days = daysBetween(today, due);
  if (days < 0) {
    const late = -days;
    return { kind: 'overdue', due, days, text: `Overdue by ${late} ${late === 1 ? 'day' : 'days'}` };
  }
  if (days === 0) return { kind: 'today', due, days, text: 'Due today' };
  if (days === 1) return { kind: 'soon', due, days, text: 'Due tomorrow' };
  if (days === 2) return { kind: 'soon', due, days, text: 'Due in 2 days' };
  return { kind: 'later', due, days, text: `Due ${formatDate(due, false)}` };
}

/** Most urgent first: the most overdue at the top, then by due date, then by name. */
export function byUrgency(a: ReturnVisit, b: ReturnVisit): number {
  return dueStatus(a).due.localeCompare(dueStatus(b).due) || a.name.localeCompare(b.name);
}

/** Return visits still being called on (not yet Bible students). */
export const activeReturnVisits = (all: ReturnVisit[]) => all.filter(rv => !rv.studentId);
