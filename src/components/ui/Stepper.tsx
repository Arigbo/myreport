'use client';

import React, { useId } from 'react';
import { Minus, Plus } from 'lucide-react';

interface StepperProps {
  label: React.ReactNode;
  icon?: React.ReactNode;
  value: number | '';
  onChange: (value: number | '') => void;
  step?: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  hint?: React.ReactNode;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** A number field with large − and + buttons, easy to use with a thumb. Typing still works. */
export default function Stepper({ label, icon, value, onChange, step = 1, min = 0, max, disabled, hint }: StepperProps) {
  const id = useId();
  const current = value === '' ? 0 : value;
  const clamp = (n: number) => Math.max(min, max === undefined ? n : Math.min(max, n));

  return (
    <div className="field stepper-field">
      <label htmlFor={id}>
        {icon}
        {label}
      </label>
      <div className="stepper">
        <button
          type="button"
          onClick={() => onChange(clamp(round(current - step)))}
          disabled={disabled || current <= min}
          aria-label="Decrease"
          tabIndex={-1}
        >
          <Minus size={18} />
        </button>
        <input
          id={id}
          type="number"
          inputMode={step % 1 === 0 ? 'numeric' : 'decimal'}
          value={value}
          min={min}
          max={max}
          step={step}
          placeholder="0"
          disabled={disabled}
          onChange={e => {
            const raw = e.target.value;
            if (raw === '') return onChange('');
            const n = Number(raw);
            if (!Number.isNaN(n)) onChange(clamp(n));
          }}
          onFocus={e => e.target.select()}
        />
        <button
          type="button"
          onClick={() => onChange(clamp(round(current + step)))}
          disabled={disabled || (max !== undefined && current >= max)}
          aria-label="Increase"
          tabIndex={-1}
        >
          <Plus size={18} />
        </button>
      </div>
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}
