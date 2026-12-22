'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { BibleStudent } from '@/lib/types';

export type StudentFields = Pick<BibleStudent, 'name' | 'meetingDays' | 'phoneNumber' | 'isWhatsApp'>;

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Flexible'];

interface StudentFormModalProps {
  initial?: StudentFields;
  onCancel: () => void;
  onSave: (fields: StudentFields) => Promise<void>;
}

/** Add or edit a Bible student's details. */
export default function StudentFormModal({ initial, onCancel, onSave }: StudentFormModalProps) {
  const [fields, setFields] = useState<StudentFields>(
    initial ?? { name: '', meetingDays: [], phoneNumber: '', isWhatsApp: false },
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Older students were saved with "Custom"; show it as "Flexible".
  const days = (fields.meetingDays || []).map(d => (d === 'Custom' ? 'Flexible' : d));

  const toggleDay = (day: string) =>
    setFields(prev => {
      const current = (prev.meetingDays || []).map(d => (d === 'Custom' ? 'Flexible' : d));
      return { ...prev, meetingDays: current.includes(day) ? current.filter(d => d !== day) : [...current, day] };
    });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fields.name.trim()) return setError("Enter the student's name.");
    setSaving(true);
    setError('');
    try {
      await onSave({ ...fields, name: fields.name.trim(), phoneNumber: fields.phoneNumber?.trim() || '', meetingDays: days });
    } catch (err) {
      setError((err as Error).message || 'Could not save.');
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop animate-fade" role="dialog" aria-modal="true" aria-labelledby="student-form-title">
      <form onSubmit={handleSubmit} className="glass card modal" noValidate>
        <div className="modal-header">
          <h3 id="student-form-title">{initial ? 'Edit student' : 'Add Bible student'}</h3>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="form-group">
          <label htmlFor="student-name">Name</label>
          <input
            id="student-name"
            value={fields.name}
            onChange={e => setFields({ ...fields, name: e.target.value })}
            placeholder="Full name"
            autoFocus
          />
        </div>

        <div className="form-group">
          <label htmlFor="student-phone">Phone number (optional)</label>
          <input
            id="student-phone"
            type="tel"
            value={fields.phoneNumber || ''}
            onChange={e => setFields({ ...fields, phoneNumber: e.target.value })}
            placeholder="+234…"
          />
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10, marginBottom: 0, fontWeight: 400 }}>
            <input
              type="checkbox"
              checked={!!fields.isWhatsApp}
              onChange={e => setFields({ ...fields, isWhatsApp: e.target.checked })}
              style={{ width: 18, height: 18 }}
            />
            This number is on WhatsApp
          </label>
        </div>

        <div className="form-group">
          <label>Usual study days (optional)</label>
          <div className="chip-row">
            {DAYS.map(day => (
              <button key={day} type="button" className={`chip${days.includes(day) ? ' selected' : ''}`} onClick={() => toggleDay(day)}>
                {day}
              </button>
            ))}
          </div>
        </div>

        {error && <div className="notice error" style={{ marginTop: 16 }}>{error}</div>}

        <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
          <button type="button" onClick={onCancel} className="btn btn-outline" style={{ flex: 1 }}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={saving}>
            {saving ? 'Saving…' : initial ? 'Save changes' : 'Add student'}
          </button>
        </div>
      </form>
    </div>
  );
}
