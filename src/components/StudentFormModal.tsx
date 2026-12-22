'use client';

import React, { useState } from 'react';
import { Phone } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import Notice from '@/components/ui/Notice';
import { DAYS, DayChips } from '@/components/ProfileFields';
import type { BibleStudent } from '@/lib/types';

export type StudentFields = Pick<BibleStudent, 'name' | 'meetingDays' | 'phoneNumber' | 'isWhatsApp'>;

interface StudentFormModalProps {
  initial?: StudentFields;
  onCancel: () => void;
  onSave: (fields: StudentFields) => Promise<void>;
}

/** Add or edit a Bible student's details. */
export default function StudentFormModal({ initial, onCancel, onSave }: StudentFormModalProps) {
  // Older students were saved with "Custom"; show it as "Flexible".
  const [fields, setFields] = useState<StudentFields>(() => {
    const base = initial ?? { name: '', meetingDays: [], phoneNumber: '', isWhatsApp: false };
    return { ...base, meetingDays: (base.meetingDays || []).map(d => (d === 'Custom' ? 'Flexible' : d)) };
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fields.name.trim()) return setError("Enter the student's name.");
    setSaving(true);
    setError('');
    try {
      await onSave({ ...fields, name: fields.name.trim(), phoneNumber: fields.phoneNumber?.trim() || '' });
    } catch (err) {
      setError((err as Error).message || 'Could not save.');
      setSaving(false);
    }
  };

  return (
    <Modal
      title={initial ? 'Edit student' : 'Add a Bible student'}
      onClose={onCancel}
      onSubmit={handleSubmit}
      footer={
        <>
          <button type="button" onClick={onCancel} className="btn btn-secondary">
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : initial ? 'Save changes' : 'Add student'}
          </button>
        </>
      }
    >
      <div className="field">
        <label htmlFor="student-name">Name</label>
        <input
          id="student-name" maxLength={200}
          value={fields.name}
          onChange={e => {
            setFields({ ...fields, name: e.target.value });
            setError('');
          }}
          placeholder="Full name"
          autoComplete="off"
          data-autofocus
        />
      </div>

      <div className="field">
        <label htmlFor="student-phone">Phone number (optional)</label>
        <div className="input-wrap">
          <Phone size={18} />
          <input
            id="student-phone"
            type="tel"
            inputMode="tel"
            value={fields.phoneNumber || ''}
            onChange={e => setFields({ ...fields, phoneNumber: e.target.value })}
            placeholder="+234 801 234 5678" maxLength={40}
          />
        </div>
        <label className="check-row">
          <input type="checkbox" checked={!!fields.isWhatsApp} onChange={e => setFields({ ...fields, isWhatsApp: e.target.checked })} />
          This number is on WhatsApp
        </label>
      </div>

      <div className="field">
        <span className="label">Usual study days (optional)</span>
        <DayChips value={fields.meetingDays || []} onChange={days => setFields({ ...fields, meetingDays: days })} days={[...DAYS, 'Flexible']} label="Usual study days" />
      </div>

      {error && <Notice tone="error" className="mt-2">{error}</Notice>}
    </Modal>
  );
}
