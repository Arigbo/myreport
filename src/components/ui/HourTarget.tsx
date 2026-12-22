import React from 'react';
import { currentMonthStr } from '@/lib/dates';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Progress toward a pioneer's monthly hour target: a thin bar and one line of text.
 * This month it counts the hours and days left; a past month says whether the target was met.
 */
export default function HourTarget({ hours, target, month, className = '' }: { hours: number; target: number; month: string; className?: string }) {
  const thisMonth = currentMonthStr();
  const met = hours >= target;
  const left = Math.max(0, Math.round((target - hours) * 100) / 100);
  const percent = Math.min(100, (hours / target) * 100);

  let text: string;
  if (month === thisMonth) {
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysLeft = daysInMonth - now.getDate() + 1;
    text = met
      ? `${target} hour target reached`
      : `${plural(left, 'hour', 'hours')} to go of ${target} · ${plural(daysLeft, 'day', 'days')} left`;
  } else if (month < thisMonth) {
    text = met ? `Reached the ${target} hour target` : `${plural(left, 'hour', 'hours')} short of the ${target} hour target`;
  } else {
    text = `${target} hour target`;
  }

  return (
    <div className={`hour-target ${className}`} data-met={met}>
      <div
        className="hour-target-bar"
        role="progressbar"
        aria-label="Hours toward your monthly target"
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={Math.min(hours, target)}
      >
        <span style={{ width: `${percent}%` }} />
      </div>
      <p className="hour-target-text">{text}</p>
    </div>
  );
}
