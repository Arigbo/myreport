'use client';

import React, { useMemo, useState } from 'react';
import { BookOpen, X } from 'lucide-react';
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
    <div className="modal-backdrop animate-fade" role="dialog" aria-modal="true" aria-labelledby="study-modal-title">
      <form onSubmit={handleSubmit} className="glass card modal" noValidate>
        <div className="modal-header">
          <div>
            <h3 id="study-modal-title">{title ?? `Study with ${student.name}`}</h3>
            <p>What did you study, and where did you start and stop?</p>
          </div>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {!initial && last && (
          <div className="notice info" style={{ marginBottom: 18 }}>
            <BookOpen size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              Last time ({formatDate(last.date, false)}): <strong>{last.materialTitle}</strong>, {formatRange(last)}. We&apos;ve started you from there.
            </span>
          </div>
        )}

        {withDate && (
          <div className="form-group">
            <label htmlFor="study-date">Date</label>
            <input
              id="study-date"
              type="date"
              value={draft.date}
              max={todayStr()}
              disabled={dateLocked}
              onChange={e => set('date', e.target.value)}
            />
            {dateLocked && <p className="field-hint">This study is part of a daily log, so its date follows the log.</p>}
            {errors.date && <p className="field-error">{errors.date}</p>}
          </div>
        )}

        <div className="form-group">
          <label>What did you study?</label>
          <div className="chip-row" role="radiogroup" aria-label="Type of publication">
            {MATERIAL_TYPES.map(t => (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={draft.materialType === t.value}
                className={`chip${draft.materialType === t.value ? ' selected' : ''}`}
                onClick={() => set('materialType', t.value as MaterialType)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="study-title">Title</label>
          <input
            id="study-title"
            list={listId}
            value={draft.materialTitle}
            onChange={e => set('materialTitle', e.target.value)}
            placeholder="e.g. Enjoy Life Forever!"
            autoComplete="off"
          />
          <datalist id={listId}>
            {suggestions.map(s => (
              <option key={s} value={s} />
            ))}
          </datalist>
          {errors.materialTitle && <p className="field-error">{errors.materialTitle}</p>}
        </div>

        <div className="form-group">
          <label htmlFor="study-unit">Where</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(110px, 1fr) 1fr 1fr', gap: 10 }}>
            <select id="study-unit" value={draft.unit} onChange={e => set('unit', e.target.value)} aria-label="Counted in">
              {UNITS.map(u => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
              <option value="Other">Other</option>
            </select>
            <div>
              <input value={draft.start} onChange={e => set('start', e.target.value)} placeholder="Started at" aria-label="Started at" inputMode="text" />
            </div>
            <div>
              <input value={draft.stop} onChange={e => set('stop', e.target.value)} placeholder="Stopped at" aria-label="Stopped at" inputMode="text" />
            </div>
          </div>
          <p className="field-hint">For example Lesson 12 → 13, or Chapter 4 paragraph 6 → Chapter 5.</p>
          {(errors.start || errors.stop) && <p className="field-error">{errors.start || errors.stop}</p>}
        </div>

        <div className="form-group">
          <label htmlFor="study-notes">Notes (optional)</label>
          <textarea
            id="study-notes"
            rows={2}
            value={draft.notes ?? ''}
            onChange={e => set('notes', e.target.value)}
            placeholder="Questions to follow up, scriptures you read…"
          />
        </div>

        {footnote && <p className="field-hint" style={{ marginTop: 14 }}>{footnote}</p>}
        {saveError && <div className="notice error" style={{ marginTop: 14 }}>{saveError}</div>}

        <div style={{ display: 'flex', gap: 12, marginTop: 22 }}>
          <button type="button" onClick={onCancel} className="btn btn-outline" style={{ flex: 1 }}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={saving}>
            {saving ? 'Saving…' : saveLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
