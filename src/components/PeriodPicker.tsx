'use client';

import React, { useState } from 'react';
import { MAX_INTERVAL_DAYS, PERIODS } from '@/lib/returnVisits';

/** How often to go back: a few common periods, or any number of days. */
export default function PeriodPicker({ value, onChange, id }: { value: number; onChange: (days: number) => void; id: string }) {
  const preset = PERIODS.some(p => p.days === value);
  const [custom, setCustom] = useState(!preset);
  const [text, setText] = useState(String(value));

  return (
    <>
      <div className="chip-row" role="radiogroup" aria-labelledby={`${id}-label`}>
        {PERIODS.map(p => (
          <button
            key={p.days}
            type="button"
            role="radio"
            className="chip"
            aria-checked={!custom && value === p.days}
            onClick={() => {
              setCustom(false);
              onChange(p.days);
            }}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          role="radio"
          className="chip"
          aria-checked={custom}
          onClick={() => {
            setCustom(true);
            setText(String(value));
          }}
        >
          Other
        </button>
      </div>
      {custom && (
        <div className="row mt-2" style={{ gap: 10 }}>
          <input
            id={`${id}-days`}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_INTERVAL_DAYS}
            value={text}
            aria-label="Days between visits"
            style={{ width: 96 }}
            onChange={e => {
              setText(e.target.value);
              const n = Math.round(Number(e.target.value));
              if (n >= 1 && n <= MAX_INTERVAL_DAYS) onChange(n);
            }}
          />
          <span className="text-sm muted">days between visits</span>
        </div>
      )}
    </>
  );
}
