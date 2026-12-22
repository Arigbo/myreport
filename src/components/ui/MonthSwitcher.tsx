'use client';

import React, { useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import Modal from './Modal';
import { addMonths, currentMonthStr, monthLabel } from '@/lib/dates';

const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleString(undefined, { month: 'short' }));

interface MonthSwitcherProps {
  month: string; // "YYYY-MM"
  onChange: (month: string) => void;
  /** Allow months after the current one (default: no). */
  allowFuture?: boolean;
}

/** ‹ December 2026 › with a month grid behind the label. */
export default function MonthSwitcher({ month, onChange, allowFuture = false }: MonthSwitcherProps) {
  const [open, setOpen] = useState(false);
  const thisMonth = currentMonthStr();
  const atLatest = !allowFuture && month >= thisMonth;

  return (
    <>
      <div className="month-switcher" role="group" aria-label="Month">
        <button type="button" className="icon-btn" onClick={() => onChange(addMonths(month, -1))} aria-label="Previous month">
          <ChevronLeft size={18} />
        </button>
        <button type="button" className="month-switcher-label" onClick={() => setOpen(true)} aria-haspopup="dialog">
          <Calendar size={16} /> {monthLabel(month)}
        </button>
        <button type="button" className="icon-btn" onClick={() => onChange(addMonths(month, 1))} disabled={atLatest} aria-label="Next month">
          <ChevronRight size={18} />
        </button>
      </div>
      {open && (
        <MonthPicker
          month={month}
          allowFuture={allowFuture}
          onClose={() => setOpen(false)}
          onPick={m => {
            onChange(m);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

function MonthPicker({ month, allowFuture, onPick, onClose }: { month: string; allowFuture: boolean; onPick: (m: string) => void; onClose: () => void }) {
  const [year, setYear] = useState(Number(month.slice(0, 4)));
  const thisMonth = currentMonthStr();
  const thisYear = Number(thisMonth.slice(0, 4));

  return (
    <Modal title="Choose a month" size="sm" onClose={onClose}>
      <div className="row row-between mb-2">
        <button type="button" className="icon-btn icon-btn-bordered" onClick={() => setYear(y => y - 1)} aria-label="Previous year">
          <ChevronLeft size={18} />
        </button>
        <strong style={{ fontSize: '1.125rem' }} aria-live="polite">{year}</strong>
        <button
          type="button"
          className="icon-btn icon-btn-bordered"
          onClick={() => setYear(y => y + 1)}
          disabled={!allowFuture && year >= thisYear}
          aria-label="Next year"
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="month-grid">
        {MONTHS.map((label, i) => {
          const value = `${year}-${String(i + 1).padStart(2, '0')}`;
          return (
            <button
              key={value}
              type="button"
              aria-current={value === month ? 'true' : undefined}
              disabled={!allowFuture && value > thisMonth}
              onClick={() => onPick(value)}
            >
              {label}
            </button>
          );
        })}
      </div>
      {month !== thisMonth && (
        <button type="button" className="btn btn-soft btn-block mt-2" onClick={() => onPick(thisMonth)}>
          Go to {monthLabel(thisMonth)}
        </button>
      )}
    </Modal>
  );
}
