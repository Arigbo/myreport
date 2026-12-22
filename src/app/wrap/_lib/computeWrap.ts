import type { BibleStudent, ReportEntry, Role } from '@/context/AppContext';

/** A month that was sent to the overseer as totals (it may have no daily logs). */
export interface SentMonth {
  month: string; // YYYY-MM
  totals?: {
    hours?: number;
    returnVisits?: number;
    bibleStudies?: number;
    publications?: number;
    attendance?: boolean;
    attendanceCount?: number;
    studentStudyCounts?: Record<string, number>;
  };
}

export interface MonthStat {
  index: number;
  short: string;
  name: string;
  hours: number;
  days: number;
  returnVisits: number;
  publications: number;
  /** The value the charts use: hours for pioneers, days for publishers. */
  value: number;
}

export interface WrapStats {
  year: number;
  firstName: string;
  showHours: boolean;
  hasData: boolean;
  totalHours: number;
  daysOut: number;
  monthsActive: number;
  returnVisits: number;
  publications: number;
  meetings: number;
  peakStudies: number;
  studentsCount: number;
  studySessions: number;
  topStudent: { name: string; sessions: number } | null;
  monthly: MonthStat[];
  topMonth: MonthStat | null;
  longestStreak: { days: number; start: string; end: string } | null;
  favoriteWeekday: { name: string; count: number; share: number } | null;
  weekendShare: number;
  biggestDay: { date: string; hours: number } | null;
  firstDay: string | null;
  persona: { title: string; blurb: string };
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_MS = 86_400_000;

const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
const pad = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD → UTC midnight, so weekday and streak maths never drift with time zones. */
const dayStamp = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
};

const sessionsOf = (counts?: Record<string, number>) =>
  Object.values(counts || {}).reduce((sum, c) => sum + num(c), 0);

/** A day counts as a day in the ministry when something was done, not only a meeting attended. */
export const isMinistryDay = (r: ReportEntry) =>
  num(r.hours) > 0 ||
  num(r.returnVisits) > 0 ||
  num(r.publications) > 0 ||
  num(r.bibleStudies) > 0 ||
  sessionsOf(r.studentStudyCounts) > 0;

export const formatDay = (date: string, withWeekday = false) =>
  new Date(dayStamp(date)).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'long',
    day: 'numeric',
    ...(withWeekday ? { weekday: 'long' } : {}),
  });

export const formatNumber = (value: number, decimals = 0) =>
  value.toLocaleString('en-US', { maximumFractionDigits: decimals, minimumFractionDigits: 0 });

export function availableYears(reports: ReportEntry[], sent: SentMonth[]): number[] {
  const years = new Set<number>();
  reports.forEach(r => years.add(Number(r.date.slice(0, 4))));
  sent.forEach(s => years.add(Number(s.month.slice(0, 4))));
  return [...years].filter(Boolean).sort((a, b) => b - a);
}

function pickPersona(s: Omit<WrapStats, 'persona'>): WrapStats['persona'] {
  const days = Math.max(1, s.daysOut);
  if (s.studentsCount >= 3 || s.studySessions >= 40) {
    return { title: 'The Teacher', blurb: "You didn't just share the message. You stayed to explain it." };
  }
  if ((s.longestStreak?.days ?? 0) >= 7 || s.monthsActive >= 11) {
    return { title: 'The Steady Flame', blurb: 'Rain or shine, month after month, you kept showing up.' };
  }
  if (s.weekendShare >= 0.6 && s.daysOut >= 8) {
    return { title: 'The Weekend Warrior', blurb: 'Saturdays and Sundays were yours. You made them count.' };
  }
  if (s.returnVisits / days >= 1) {
    return { title: 'The Shepherd', blurb: 'You went back. Again, and again, and again.' };
  }
  if (s.publications / days >= 2) {
    return { title: 'The Sower', blurb: 'You left something worth reading at door after door.' };
  }
  return { title: 'The Faithful One', blurb: 'Quiet, consistent, and there when it counted.' };
}

export function computeWrap(input: {
  year: number;
  name?: string;
  role?: Role;
  reports: ReportEntry[];
  sent: SentMonth[];
  students: Pick<BibleStudent, 'id' | 'name'>[];
}): WrapStats {
  const { year, reports, sent, students } = input;
  const prefix = `${year}-`;
  const showHours = (input.role ?? 'baptised') !== 'baptised';
  const firstName = (input.name || '').trim().split(/\s+/)[0] || 'friend';

  const yearReports = reports.filter(r => r.date.startsWith(prefix));
  const ministryDays = yearReports.filter(isMinistryDay).sort((a, b) => a.date.localeCompare(b.date));
  const sentByMonth = new Map(sent.filter(s => s.month.startsWith(prefix)).map(s => [s.month, s]));
  const studentSessions = new Map<string, number>();
  const addSessions = (counts?: Record<string, number>) =>
    Object.entries(counts || {}).forEach(([id, c]) => {
      if (num(c) > 0) studentSessions.set(id, (studentSessions.get(id) || 0) + num(c));
    });

  let meetings = 0;
  let peakStudies = 0;

  const monthly: MonthStat[] = MONTHS.map((name, index) => {
    const key = `${year}-${pad(index + 1)}`;
    const daily = yearReports.filter(r => r.date.startsWith(key));
    const stat: MonthStat = { index, name, short: name.slice(0, 3), hours: 0, days: 0, returnVisits: 0, publications: 0, value: 0 };

    if (daily.length) {
      // Daily logs are the most detailed source, so they win over sent totals.
      daily.forEach(r => {
        stat.hours += num(r.hours);
        stat.returnVisits += num(r.returnVisits);
        stat.publications += num(r.publications);
        meetings += num(r.attendanceCount) || (r.attendance ? 1 : 0);
        peakStudies = Math.max(peakStudies, num(r.bibleStudies));
        addSessions(r.studentStudyCounts);
        if (isMinistryDay(r)) stat.days += 1;
      });
    } else {
      const totals = sentByMonth.get(key)?.totals;
      if (totals) {
        stat.hours = num(totals.hours);
        stat.returnVisits = num(totals.returnVisits);
        stat.publications = num(totals.publications);
        meetings += num(totals.attendanceCount) || (totals.attendance ? 1 : 0);
        peakStudies = Math.max(peakStudies, num(totals.bibleStudies));
        addSessions(totals.studentStudyCounts);
      }
    }
    stat.hours = Math.round(stat.hours * 10) / 10;
    stat.value = showHours ? stat.hours : stat.days || stat.returnVisits;
    return stat;
  });

  const active = monthly.filter(m => m.hours > 0 || m.days > 0 || m.returnVisits > 0 || m.publications > 0);
  const topMonth = active.length ? active.reduce((best, m) => (m.value > best.value ? m : best)) : null;

  // Longest run of consecutive days in the ministry.
  let longestStreak: WrapStats['longestStreak'] = null;
  let runStart = 0;
  for (let i = 0; i < ministryDays.length; i++) {
    const continues = i > 0 && dayStamp(ministryDays[i].date) - dayStamp(ministryDays[i - 1].date) === DAY_MS;
    if (!continues) runStart = i;
    const length = i - runStart + 1;
    if (!longestStreak || length > longestStreak.days) {
      longestStreak = { days: length, start: ministryDays[runStart].date, end: ministryDays[i].date };
    }
  }

  const weekdayCounts = new Array(7).fill(0);
  ministryDays.forEach(r => weekdayCounts[new Date(dayStamp(r.date)).getUTCDay()]++);
  const favoriteIndex = weekdayCounts.indexOf(Math.max(...weekdayCounts));
  const favoriteWeekday = ministryDays.length
    ? { name: WEEKDAYS[favoriteIndex], count: weekdayCounts[favoriteIndex], share: weekdayCounts[favoriteIndex] / ministryDays.length }
    : null;
  const weekendShare = ministryDays.length ? (weekdayCounts[0] + weekdayCounts[6]) / ministryDays.length : 0;

  const biggest = showHours
    ? ministryDays.reduce<ReportEntry | null>((best, r) => (num(r.hours) > num(best?.hours) ? r : best), null)
    : null;

  const nameById = new Map(students.map(s => [s.id, s.name]));
  let topStudent: WrapStats['topStudent'] = null;
  for (const [id, sessions] of studentSessions) {
    const name = nameById.get(id);
    if (name && (!topStudent || sessions > topStudent.sessions)) topStudent = { name: name.split(/\s+/)[0], sessions };
  }

  const base = {
    year,
    firstName,
    showHours,
    hasData: active.length > 0,
    totalHours: Math.round(monthly.reduce((s, m) => s + m.hours, 0) * 10) / 10,
    daysOut: ministryDays.length,
    monthsActive: active.length,
    returnVisits: monthly.reduce((s, m) => s + m.returnVisits, 0),
    publications: monthly.reduce((s, m) => s + m.publications, 0),
    meetings,
    peakStudies,
    studentsCount: studentSessions.size,
    studySessions: [...studentSessions.values()].reduce((s, c) => s + c, 0),
    topStudent,
    monthly,
    topMonth,
    longestStreak,
    favoriteWeekday,
    weekendShare,
    biggestDay: biggest && num(biggest.hours) > 0 ? { date: biggest.date, hours: num(biggest.hours) } : null,
    firstDay: ministryDays[0]?.date ?? null,
  };

  return { ...base, persona: pickPersona(base) };
}
