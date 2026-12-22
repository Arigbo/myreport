/**
 * Builds an .ics calendar file for the congregation's field service schedule: one weekly event per day,
 * each with a reminder an hour before. Importing it into the phone's calendar gives free reminders,
 * with no server needed.
 */

const DAY_CODES: Record<string, { code: string; index: number }> = {
  Sunday: { code: 'SU', index: 0 },
  Monday: { code: 'MO', index: 1 },
  Tuesday: { code: 'TU', index: 2 },
  Wednesday: { code: 'WE', index: 3 },
  Thursday: { code: 'TH', index: 4 },
  Friday: { code: 'FR', index: 5 },
  Saturday: { code: 'SA', index: 6 },
};

const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
/** Floating local time: the event happens at this clock time wherever the phone is. */
const local = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;

export function buildScheduleIcs(schedule: { day: string; startTime: string }[], reminderMinutes = 60): string {
  const now = new Date();
  const events = schedule
    .filter(s => DAY_CODES[s.day] && /^\d{1,2}:\d{2}$/.test(s.startTime))
    .map(s => {
      const { code, index } = DAY_CODES[s.day];
      const [h, m] = s.startTime.split(':').map(Number);
      const first = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m);
      first.setDate(first.getDate() + ((index - first.getDay() + 7) % 7));
      const end = new Date(first.getTime() + 2 * 60 * 60 * 1000);
      return [
        'BEGIN:VEVENT',
        `UID:myreport-service-${code}-${s.startTime.replace(':', '')}@myreport`,
        `DTSTAMP:${stamp(now)}`,
        `DTSTART:${local(first)}`,
        `DTEND:${local(end)}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${code}`,
        'SUMMARY:Field service',
        'DESCRIPTION:Congregation field service. Log your activity in MyReport afterwards.',
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        'DESCRIPTION:Field service starts soon',
        `TRIGGER:-PT${reminderMinutes}M`,
        'END:VALARM',
        'END:VEVENT',
      ].join('\r\n');
    });

  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MyReport//Field service schedule//EN', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR', ''].join('\r\n');
}
