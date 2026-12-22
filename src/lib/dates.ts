/**
 * Date helpers that work in the user's own time zone.
 *
 * Report dates are stored as plain "YYYY-MM-DD" strings. `new Date().toISOString()` gives the UTC date,
 * which is the wrong day for part of every night outside UTC, so use these instead.
 */

const pad = (n: number) => String(n).padStart(2, '0');

/** A Date as "YYYY-MM-DD" in local time. */
export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Today as "YYYY-MM-DD" in local time. */
export function todayStr(): string {
  return toDateStr(new Date());
}

/** This month as "YYYY-MM" in local time. */
export function currentMonthStr(): string {
  return todayStr().slice(0, 7);
}

/** Parses "YYYY-MM-DD" as a local date (not UTC midnight). */
export function parseDateStr(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** "YYYY-MM" shifted by a number of months. */
export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

/** The `count` months ending with `end` (oldest first). */
export function monthsEndingAt(end: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addMonths(end, i - count + 1));
}

/** "December 2026" */
export function monthLabel(month: string, style: 'long' | 'short' = 'long'): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString(undefined, { month: style, year: 'numeric' });
}

/** "Dec" */
export function monthShort(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString(undefined, { month: 'short' });
}

/** "Mon, 22 Dec 2026" (or without the year). */
export function formatDate(date: string, withYear = true): string {
  return parseDateStr(date).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(withYear ? { year: 'numeric' } : {}),
  });
}
