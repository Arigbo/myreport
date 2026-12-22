import type { MonthTotals, ReportEntry, Role, SentReport } from './types';

export const emptyTotals = (): MonthTotals => ({
  hours: 0,
  returnVisits: 0,
  bibleStudies: 0,
  publications: 0,
  attendance: false,
  attendanceCount: 0,
  studentStudyCounts: {},
});

/**
 * Adds up a month of daily logs.
 *
 * Bible studies is the number of *different* students studied with during the month (the way the report
 * card counts them). Logs saved before students were tracked only have a number, so the larger of the
 * two is used.
 */
export function totalsFromLogs(logs: ReportEntry[]): MonthTotals {
  const totals = emptyTotals();
  let legacyStudies = 0;
  for (const log of logs) {
    totals.hours += Number(log.hours) || 0;
    totals.returnVisits += Number(log.returnVisits) || 0;
    totals.publications += Number(log.publications) || 0;
    totals.attendance = totals.attendance || !!log.attendance;
    totals.attendanceCount += Number(log.attendanceCount) || (log.attendance ? 1 : 0);
    const counts = log.studentStudyCounts || {};
    const ids = Object.keys(counts).filter(id => counts[id] > 0);
    ids.forEach(id => (totals.studentStudyCounts[id] = (totals.studentStudyCounts[id] || 0) + counts[id]));
    if (ids.length === 0) legacyStudies = Math.max(legacyStudies, Number(log.bibleStudies) || 0);
  }
  totals.bibleStudies = Math.max(Object.keys(totals.studentStudyCounts).length, legacyStudies);
  totals.hours = Math.round(totals.hours * 100) / 100;
  return totals;
}

export function logsForMonth(reports: ReportEntry[], month: string) {
  return reports.filter(r => r.date.startsWith(month));
}

export interface MonthSummary {
  totals: MonthTotals;
  /** Where the numbers come from: the report that was sent, the daily logs, or nothing yet. */
  source: 'sent' | 'logs' | 'none';
  sent?: SentReport;
  logCount: number;
}

/** A month's totals: the sent report's numbers if it was sent, otherwise the daily logs. */
export function summarizeMonth(month: string, reports: ReportEntry[], sentReports: SentReport[]): MonthSummary {
  const logs = logsForMonth(reports, month);
  const sent = sentReports.find(s => s.month === month);
  if (sent?.totals) {
    return { totals: { ...emptyTotals(), ...sent.totals }, source: 'sent', sent, logCount: logs.length };
  }
  if (logs.length) return { totals: totalsFromLogs(logs), source: 'logs', sent, logCount: logs.length };
  return { totals: emptyTotals(), source: 'none', sent, logCount: 0 };
}

export const isPioneerRole = (role?: string) => !!role && role !== 'baptised';

/**
 * The hours each kind of pioneer is asked to reach in a month. Publishers don't report hours, and special
 * pioneers have no target here yet, so neither gets one. Change a number here and every page follows.
 */
export const MONTHLY_HOUR_TARGETS: Partial<Record<Role, number>> = {
  regular: 50,
  auxiliary: 20,
};

export const monthlyHourTarget = (role?: Role): number | undefined => (role ? MONTHLY_HOUR_TARGETS[role] : undefined);

/**
 * Leaves students who have been deleted out of a log's student counts.
 * Returns null when every student in it still exists.
 */
export function dropDeletedStudents(counts: Record<string, number> | undefined, known: Set<string>) {
  if (!counts) return null;
  const ids = Object.keys(counts);
  const kept = ids.filter(id => known.has(id));
  if (kept.length === ids.length) return null;
  const next = Object.fromEntries(kept.map(id => [id, counts[id]]));
  return { counts: next, studied: kept.filter(id => next[id] > 0).length, removed: ids.length - kept.length };
}
