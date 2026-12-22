import type { ReportEntry } from '@/context/AppContext';

/** Sample data for /wrap?demo=1, so the experience can be previewed before a year of reports exists. */

export const DEMO_PROFILE = { name: 'Ada', role: 'regular' as const };

export const DEMO_STUDENTS = [
  { id: 'demo-grace', name: 'Grace' },
  { id: 'demo-daniel', name: 'Daniel' },
  { id: 'demo-amara', name: 'Amara' },
  { id: 'demo-tobi', name: 'Tobi' },
];

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export function demoReports(year: number): ReportEntry[] {
  const random = seeded(year * 31 + 7);
  const today = new Date();
  const last = year === today.getFullYear() ? Date.UTC(year, today.getMonth(), today.getDate()) : Date.UTC(year, 11, 31);
  const reports: ReportEntry[] = [];

  for (let t = Date.UTC(year, 0, 3); t <= last; t += 86_400_000) {
    const d = new Date(t);
    const weekday = d.getUTCDay();
    const month = d.getUTCMonth();
    const meeting = weekday === 4 || weekday === 0;
    // Saturdays nearly always, plus a few weekdays; a busier stretch around the spring campaign and autumn.
    const busy = month === 2 || month === 3 || month === 9;
    const goesOut = weekday === 6 ? random() < 0.93 : random() < (busy ? 0.55 : 0.38);
    if (!goesOut && !meeting) continue;

    const studied = goesOut
      ? DEMO_STUDENTS.filter((_, i) => random() < [0.22, 0.14, 0.1, 0.05][i])
      : [];
    const hours = goesOut ? Math.round((1 + random() * (weekday === 6 ? 4 : 2.5)) * 2) / 2 : 0;
    const date = d.toISOString().slice(0, 10);

    reports.push({
      id: `demo-${date}`,
      userId: 'demo',
      date,
      attendance: meeting,
      attendanceCount: meeting ? 1 : 0,
      hours,
      returnVisits: goesOut ? Math.floor(random() * 3.2) : 0,
      bibleStudies: studied.length,
      publications: goesOut ? Math.floor(random() * 4) : 0,
      studentStudyCounts: Object.fromEntries(studied.map(s => [s.id, 1])),
      createdAt: null,
    });
  }
  return reports;
}
