'use client';

import React, { useState } from 'react';
import Modal from '@/components/ui/Modal';
import Notice from '@/components/ui/Notice';
import PeriodPicker from '@/components/PeriodPicker';
import type { ReturnVisit } from '@/lib/types';
import type { VisitDraft } from '@/context/AppContext';
import { formatDate, todayStr } from '@/lib/dates';
import { addDays } from '@/lib/returnVisits';

interface VisitModalProps {
  returnVisit: ReturnVisit;
  onCancel: () => void;
  onSave: (draft: VisitDraft) => Promise<void>;
}

/** Record a visit to a return visit, and choose when to go back. */
export default function VisitModal({ returnVisit, onCancel, onSave }: VisitModalProps) {
  const [draft, setDraft] = useState<VisitDraft>({ date: todayStr(), notes: '', intervalDays: returnVisit.intervalDays, countInLog: true });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const firstName = returnVisit.name.trim().split(/\s+/)[0];

  const set = <K extends keyof VisitDraft>(key: K, value: VisitDraft[K]) => {
    setDraft(d => ({ ...d, [key]: value }));
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.date) return setError('Pick the day of the visit.');
    if (draft.date > todayStr()) return setError("The visit can't be in the future.");
    if (draft.date < returnVisit.metOn) return setError(`That's before you met ${firstName}.`);
    setSaving(true);
    try {
      await onSave(draft);
    } catch (err) {
      setError((err as Error).message || 'Could not save.');
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Record a visit"
      subtitle={returnVisit.name}
      onClose={onCancel}
      onSubmit={handleSubmit}
      footer={
        <>
          <button type="button" onClick={onCancel} className="btn btn-secondary">
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save visit'}
          </button>
        </>
      }
    >
      <div className="field">
        <label htmlFor="visit-date">Date</label>
        <input id="visit-date" type="date" value={draft.date} min={returnVisit.metOn} max={todayStr()} onChange={e => set('date', e.target.value)} data-autofocus />
      </div>

      <div className="field">
        <label htmlFor="visit-notes">What you talked about (optional)</label>
        <textarea
          id="visit-notes"
          rows={3}
          maxLength={2000}
          value={draft.notes || ''}
          onChange={e => set('notes', e.target.value)}
          placeholder="Scripture shared, question to answer next time"
        />
      </div>

      <div className="field">
        <span className="label" id="visit-period-label">Next visit</span>
        <PeriodPicker id="visit-period" value={draft.intervalDays} onChange={days => set('intervalDays', days)} />
        {draft.date && <p className="hint">Due {formatDate(addDays(draft.date, draft.intervalDays))}.</p>}
      </div>

      <label className="check-row">
        <input type="checkbox" checked={draft.countInLog} onChange={e => set('countInLog', e.target.checked)} />
        Add 1 return visit to my log for that day
      </label>

      {error && <Notice tone="error" className="mt-2">{error}</Notice>}
    </Modal>
  );
}
