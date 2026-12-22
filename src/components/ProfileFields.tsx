'use client';

import React from 'react';
import { X } from 'lucide-react';
import type { Role } from '@/lib/types';

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const ROLES: { value: Role; label: string; hint: string }[] = [
  { value: 'baptised', label: 'Publisher', hint: 'Report days, return visits and studies' },
  { value: 'auxiliary', label: 'Auxiliary pioneer', hint: 'Also report hours and publications' },
  { value: 'regular', label: 'Regular pioneer', hint: 'Also report hours and publications' },
  { value: 'special', label: 'Special pioneer', hint: 'Also report hours and publications' },
];

/** Choose your publisher role. */
export function RolePicker({ value, onChange, name = 'role' }: { value: Role; onChange: (role: Role) => void; name?: string }) {
  return (
    <div className="role-grid" role="radiogroup" aria-label="Publisher role">
      {ROLES.map(r => (
        <label key={r.value} className={`role-option${value === r.value ? ' selected' : ''}`}>
          <input type="radio" name={name} value={r.value} checked={value === r.value} onChange={() => onChange(r.value)} />
          <span>
            <strong>{r.label}</strong>
            <span>{r.hint}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

type Schedule = { day: string; startTime: string }[];

/** One start time per day for the congregation's meetings for field service. */
export function ScheduleEditor({ schedule, onChange }: { schedule: Schedule; onChange: (schedule: Schedule) => void }) {
  const setTime = (day: string, startTime: string) => {
    const rest = schedule.filter(s => s.day !== day);
    onChange(startTime ? [...rest, { day, startTime }] : rest);
  };

  return (
    <ul className="schedule">
      {DAYS.map(day => {
        const time = schedule.find(s => s.day === day)?.startTime || '';
        return (
          <li key={day} className={`schedule-row${time ? ' set' : ''}`}>
            <label htmlFor={`time-${day}`}>{day}</label>
            <div className="row" style={{ gap: 4 }}>
              <input id={`time-${day}`} type="time" value={time} onChange={e => setTime(day, e.target.value)} aria-label={`${day} start time`} />
              <button
                type="button"
                className="icon-btn"
                onClick={() => setTime(day, '')}
                aria-label={`Clear ${day}`}
                style={{ visibility: time ? 'visible' : 'hidden' }}
              >
                <X size={16} />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Toggle chips for the days of the week. */
export function DayChips({ value, onChange, days = DAYS, label }: { value: string[]; onChange: (days: string[]) => void; days?: string[]; label: string }) {
  return (
    <div className="chip-row" role="group" aria-label={label}>
      {days.map(day => {
        const on = value.includes(day);
        return (
          <button
            key={day}
            type="button"
            className="chip"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter(d => d !== day) : [...value, day])}
          >
            <span className="hide-mobile">{day}</span>
            <span className="show-mobile">{DAYS.includes(day) ? day.slice(0, 3) : day}</span>
          </button>
        );
      })}
    </div>
  );
}
