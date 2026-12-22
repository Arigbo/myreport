'use client';

import React, { useState } from 'react';
import { MapPin, Phone } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import Notice from '@/components/ui/Notice';
import PeriodPicker from '@/components/PeriodPicker';
import type { ReturnVisitFields } from '@/context/AppContext';
import { todayStr } from '@/lib/dates';

interface ReturnVisitFormModalProps {
  initial?: ReturnVisitFields;
  onCancel: () => void;
  onSave: (fields: ReturnVisitFields) => Promise<void>;
}

/** Add or edit a return visit's details. */
export default function ReturnVisitFormModal({ initial, onCancel, onSave }: ReturnVisitFormModalProps) {
  const [fields, setFields] = useState<ReturnVisitFields>(
    () => initial ?? { name: '', metOn: todayStr(), intervalDays: 7, address: '', phoneNumber: '', isWhatsApp: false, notes: '' },
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof ReturnVisitFields>(key: K, value: ReturnVisitFields[K]) => {
    setFields(f => ({ ...f, [key]: value }));
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fields.name.trim()) return setError('Enter their name.');
    if (!fields.metOn) return setError('Pick the day you met them.');
    if (fields.metOn > todayStr()) return setError("The day you met them can't be in the future.");
    setSaving(true);
    try {
      // Cleared fields are saved as "" so they really are cleared.
      await onSave({
        ...fields,
        name: fields.name.trim(),
        address: fields.address?.trim() || '',
        phoneNumber: fields.phoneNumber?.trim() || '',
        isWhatsApp: !!fields.phoneNumber?.trim() && !!fields.isWhatsApp,
        notes: fields.notes?.trim() || '',
      });
    } catch (err) {
      setError((err as Error).message || 'Could not save.');
      setSaving(false);
    }
  };

  return (
    <Modal
      title={initial ? 'Edit return visit' : 'Add a return visit'}
      onClose={onCancel}
      onSubmit={handleSubmit}
      footer={
        <>
          <button type="button" onClick={onCancel} className="btn btn-secondary">
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : initial ? 'Save changes' : 'Add return visit'}
          </button>
        </>
      }
    >
      <div className="field">
        <label htmlFor="rv-name">Name</label>
        <input
          id="rv-name"
          maxLength={200}
          value={fields.name}
          onChange={e => set('name', e.target.value)}
          placeholder="Their name"
          autoComplete="off"
          data-autofocus
        />
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="rv-met">{initial ? 'First met' : 'Met on'}</label>
          <input id="rv-met" type="date" value={fields.metOn} max={todayStr()} onChange={e => set('metOn', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="rv-address">Address (optional)</label>
          <div className="input-wrap">
            <MapPin size={18} />
            <input id="rv-address" maxLength={300} value={fields.address || ''} onChange={e => set('address', e.target.value)} placeholder="Street, house, landmark" autoComplete="off" />
          </div>
        </div>
      </div>

      <div className="field">
        <span className="label" id="rv-period-label">Go back</span>
        <PeriodPicker id="rv-period" value={fields.intervalDays} onChange={days => set('intervalDays', days)} />
        <p className="hint">You&apos;ll be reminded when a visit is due, and warned when it&apos;s overdue.</p>
      </div>

      <div className="field">
        <label htmlFor="rv-phone">Phone number (optional)</label>
        <div className="input-wrap">
          <Phone size={18} />
          <input
            id="rv-phone"
            type="tel"
            inputMode="tel"
            maxLength={40}
            value={fields.phoneNumber || ''}
            onChange={e => set('phoneNumber', e.target.value)}
            placeholder="+234 801 234 5678"
          />
        </div>
        <label className="check-row">
          <input type="checkbox" checked={!!fields.isWhatsApp} onChange={e => set('isWhatsApp', e.target.checked)} />
          This number is on WhatsApp
        </label>
      </div>

      <div className="field">
        <label htmlFor="rv-notes">Notes (optional)</label>
        <textarea
          id="rv-notes"
          rows={3}
          maxLength={2000}
          value={fields.notes || ''}
          onChange={e => set('notes', e.target.value)}
          placeholder="What you talked about, what they were interested in"
        />
      </div>

      {error && <Notice tone="error" className="mt-2">{error}</Notice>}
    </Modal>
  );
}
