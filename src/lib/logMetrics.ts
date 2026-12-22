import type { ReportEntry } from './types';

/** Studies on a daily log: the students recorded, or the plain number on older logs. */
export const studiesOnLog = (log: ReportEntry) =>
  Object.keys(log.studentStudyCounts || {}).filter(id => (log.studentStudyCounts?.[id] || 0) > 0).length || Number(log.bibleStudies) || 0;

/** One line for a daily log: "2.5 h · 3 return visits · 1 study", or "Didn't go out". */
export function logMetrics(log: ReportEntry, pioneer: boolean): string {
  if (!log.attendance) return "Didn't share in the ministry";
  const rv = Number(log.returnVisits) || 0;
  const bs = studiesOnLog(log);
  const pubs = Number(log.publications) || 0;
  const parts = [
    pioneer ? `${Number(log.hours) || 0} h` : null,
    `${rv} return visit${rv === 1 ? '' : 's'}`,
    `${bs} stud${bs === 1 ? 'y' : 'ies'}`,
    pioneer && pubs ? `${pubs} publication${pubs === 1 ? '' : 's'}` : null,
  ];
  return parts.filter(Boolean).join(' · ');
}
