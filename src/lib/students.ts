import type { ReportEntry } from './types';
import { monthLabel } from './dates';

/**
 * What deleting a student changes in reports that haven't been sent: their studies come off those months.
 * Returns '' when it changes nothing.
 */
export function deleteImpact(studentId: string, reports: ReportEntry[], isMonthLocked: (date: string) => boolean): string {
  const logs = reports.filter(r => (r.studentStudyCounts?.[studentId] || 0) > 0 && !isMonthLocked(r.date));
  if (!logs.length) return '';
  const months = Array.from(new Set(logs.map(r => r.date.slice(0, 7)))).sort().map(m => monthLabel(m));
  const list = months.length === 1 ? months[0] : `${months.slice(0, -1).join(', ')} and ${months[months.length - 1]}`;
  return `They're on ${logs.length} daily log${logs.length === 1 ? '' : 's'} in ${list}, which you haven't sent yet. Removing them takes those studies off ${months.length === 1 ? 'that report' : 'those reports'}.`;
}
