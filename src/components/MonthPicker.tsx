'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

interface MonthPickerProps {
  currentMonth: string; // "YYYY-MM"
  onChange: (month: string) => void;
  onClose: () => void;
}

export default function MonthPicker({ currentMonth, onChange, onClose }: MonthPickerProps) {
  const [viewYear, setViewYear] = useState(parseInt(currentMonth.split('-')[0]));
  const currentMonthNum = parseInt(currentMonth.split('-')[1]) - 1;

  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];

  const years = [];
  const currentYear = new Date().getFullYear();
  for (let y = currentYear; y >= 1990; y--) {
    years.push(y);
  }

  const handleMonthClick = (monthIdx: number) => {
    const formattedMonth = (monthIdx + 1).toString().padStart(2, '0');
    onChange(`${viewYear}-${formattedMonth}`);
    onClose();
  };

  return (
    <div className="animate-fade" style={{ 
      position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', 
      backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 
    }}>
      <div className="glass card" style={{ maxWidth: '350px', width: '90%', padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button onClick={() => setViewYear(viewYear - 1)} style={{ background: 'none', padding: '4px' }}><ChevronLeft size={18} /></button>
            <select 
              value={viewYear} 
              onChange={(e) => setViewYear(parseInt(e.target.value))}
              style={{ border: 'none', fontWeight: 700, fontSize: '1.125rem', backgroundColor: 'transparent', outline: 'none' }}
            >
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
            <button onClick={() => setViewYear(viewYear + 1)} style={{ background: 'none', padding: '4px' }}><ChevronRight size={18} /></button>
          </div>
          <button onClick={onClose} style={{ background: 'none', color: 'var(--text-muted)' }}><X size={20} /></button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
          {months.map((month, idx) => {
            const isSelected = viewYear === parseInt(currentMonth.split('-')[0]) && idx === currentMonthNum;
            return (
              <button
                key={month}
                onClick={() => handleMonthClick(idx)}
                style={{
                  padding: '12px',
                  borderRadius: '12px',
                  border: '1px solid',
                  borderColor: isSelected ? 'var(--primary)' : 'var(--border)',
                  backgroundColor: isSelected ? 'var(--primary)' : 'white',
                  color: isSelected ? 'white' : 'var(--text)',
                  fontWeight: isSelected ? 600 : 400,
                  transition: 'all 0.2s ease',
                  fontSize: '0.875rem'
                }}
              >
                {month}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
