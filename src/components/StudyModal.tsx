'use client';

import React, { useMemo, useState } from 'react';
import { History } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import Notice from '@/components/ui/Notice';
import type { StudyDraft } from '@/context/AppContext';
import type { BibleStudent, MaterialType } from '@/lib/types';
import { MATERIAL_TYPES, SUGGESTED_TITLES, UNITS, formatRange, latestSession } from '@/lib/study';
import { formatDate, todayStr } from '@/lib/dates';

interface StudyModalProps {
  student: BibleStudent;
  /** Existing values when editing. */
  initial?: StudyDraft;
  /** Show and allow changing the date (the daily log supplies its own date). */
  withDate?: boolean;
  dateLocked?: boolean;
  /** Titles used with other students, offered as suggestions. */
  knownTitles?: string[];
  title?: string;
  saveLabel?: string;
  footnote?: React.ReactNode;
  onCancel: () => void;
  onSave: (draft: StudyDraft) => Promise<void> | void;
}

/**
 * Asks what was studied with a student and where you started and stopped.
 * New studies start from where the last one stopped.
 */
export default function StudyModal({
  student,
  initial,
  withDate = false,
  dateLocked = false,
  knownTitles = [],
  title,
  saveLabel = 'Save study',
  footnote,
  onCancel,
  onSave,
}: StudyModalProps) {
  const last = latestSession(student);
  const [draft, setDraft] = useState<StudyDraft>(
    () =>
      initial ?? {
        date: todayStr(),
        materialType: last?.materialType ?? 'book',
        materialTitle: last?.materialTitle ?? '',
        unit: last?.unit ?? 'Lesson',
        start: last?.stop ?? '',
        stop: '',
        notes: '',
      },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const suggestions = useMemo(() => {
    const fromStudent = (student.sessions || []).filter(s => s.materialType === draft.materialType).map(s => s.materialTitle);
    return Array.from(new Set([...fromStudent, ...knownTitles, ...(SUGGESTED_TITLES[draft.materialType] || [])])).filter(Boolean);
  }, [student.sessions, knownTitles, draft.materialType]);

  const set = <K extends keyof StudyDraft>(key: K, value: StudyDraft[K]) => {
    setDraft(prev => ({ ...prev, [key]: value }));
    setErrors(prev => ({ ...prev, [key]: '' }));
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!draft.materialTitle.trim()) e.materialTitle = 'Say which publication you studied.';
    if (!draft.start.trim()) e.start = 'Where did you start?';
    if (!draft.stop.trim()) e.stop = 'Where did you stop?';
    if (withDate && !draft.date) e.date = 'Pick the date of the study.';
    if (withDate && draft.date > todayStr()) e.date = "The study can't be in the future.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    setSaveError('');
    try {
      await onSave(draft);
    } catch (err) {
      setSaveError((err as Error).message || 'Could not save the study.');
      setSaving(false);
    }
  };

  const listId = `titles-${student.id}`;

  return (
    <Modal
      title={title ?? `Study with ${student.name}`}
      subtitle="What did you study, and where did you start and stop?"
      onClose={onCancel}
      onSubmit={handleSubmit}
      footer={
        <>
          <button type="button" onClick={onCancel} className="btn btn-secondary">
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : saveLabel}
          </button>
        </>
      }
    >
      {!initial && last && (
        <Notice tone="brand" icon={<History size={18} />} className="mb-2">
          Last time ({formatDate(last.date, false)}): <strong>{last.materialTitle}</strong>, {formatRange(last)}. We&apos;ve started you from there.
        </Notice>
      )}

      {withDate && (
        <div className="field">
          <label htmlFor="study-date">Date</label>
          <input id="study-date" type="date" value={draft.date} max={todayStr()} disabled={dateLocked} onChange={e => set('date', e.target.value)} />
          {dateLocked && <p className="hint">This study belongs to a daily log, so its date follows the log.</p>}
          {errors.date && <p className="field-error">{errors.date}</p>}
        </div>
      )}

      <div className="field">
        <span className="label">Type of publication</span>
        <div className="chip-row" role="radiogroup" aria-label="Type of publication">
          {MATERIAL_TYPES.map(t => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={draft.materialType === t.value}
              className="chip"
              onClick={() => set('materialType', t.value as MaterialType)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label htmlFor="study-title">Title</label>
        <input
          id="study-title"
          list={listId}
          value={draft.materialTitle}
          onChange={e => set('materialTitle', e.target.value)}
          placeholder="e.g. Enjoy Life Forever!"
          autoComplete="off"
          aria-invalid={!!errors.materialTitle}
        />
        <datalist id={listId}>
          {suggestions.map(s => (
            <option key={s} value={s} />
          ))}
        </datalist>
        {errors.materialTitle && <p className="field-error">{errors.materialTitle}</p>}
      </div>

      <div className="field">
        <label htmlFor="study-unit">Counted in</label>
        <select id="study-unit" value={draft.unit} onChange={e => set('unit', e.target.value)}>
          {UNITS.map(u => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
          <option value="Other">Other</option>
        </select>
      </div>

      <div className="field-row mt-2" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        <div className="field">
          <label htmlFor="study-start">Started at</label>
          <input id="study-start" value={draft.start} onChange={e => set('start', e.target.value)} placeholder="e.g. 12" aria-invalid={!!errors.start} />
          {errors.start && <p className="field-error">{errors.start}</p>}
        </div>
        <div className="field">
          <label htmlFor="study-stop">Stopped at</label>
          <input id="study-stop" value={draft.stop} onChange={e => set('stop', e.target.value)} placeholder="e.g. 13" aria-invalid={!!errors.stop} />
          {errors.stop && <p className="field-error">{errors.stop}</p>}
        </div>
      </div>
      <p className="hint">For example Lesson 12 → 13, or Chapter 4 paragraph 6 → Chapter 5.</p>

      <div className="field mt-2">
        <label htmlFor="study-notes">Notes (optional)</label>
        <textarea
          id="study-notes"
          rows={2}
          value={draft.notes ?? ''}
          onChange={e => set('notes', e.target.value)}
          placeholder="Questions to follow up, scriptures you read…"
        />
      </div>

      {footnote && <p className="hint mt-2">{footnote}</p>}
      {saveError && <Notice tone="error" className="mt-2">{saveError}</Notice>}
    </Modal>
  );
}
