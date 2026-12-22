'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft, BookOpen, CalendarDays, MessageSquare, NotebookPen, Pencil, Phone, Plus, Trash2, User,
} from 'lucide-react';
import LayoutWrapper from '@/components/LayoutWrapper';
import StudyModal from '@/components/StudyModal';
import StudentFormModal from '@/components/StudentFormModal';
import { useApp, type LogResult, type StudyDraft } from '@/context/AppContext';
import type { StudySession } from '@/lib/types';
import { formatRange, materialLabel, sortSessions } from '@/lib/study';
import { currentMonthStr, formatDate, monthLabel } from '@/lib/dates';
import { deleteImpact } from '@/lib/students';

const LOG_MESSAGE: Record<LogResult, string> = {
  created: 'Study saved, and a daily log was created for that day.',
  updated: "Study saved and added to that day's log.",
  locked: "Study saved. That month's report was already sent, so it wasn't added to the report.",
};

function StudentDetails() {
  const id = useSearchParams().get('id') || '';
  const router = useRouter();
  const {
    bibleStudents, studentsLoaded, recordStudy, updateStudySession, deleteStudySession, updateBibleStudent, deleteBibleStudent,
    reports, isMonthLocked,
  } = useApp();
  const student = bibleStudents.find(s => s.id === id);

  const [recording, setRecording] = useState(false);
  const [editing, setEditing] = useState<StudySession | null>(null);
  const [editingDetails, setEditingDetails] = useState(false);
  const [confirmDeleteSession, setConfirmDeleteSession] = useState<StudySession | null>(null);
  const [confirmDeleteStudent, setConfirmDeleteStudent] = useState(false);
  const [toast, setToast] = useState('');

  const sessions = useMemo(() => sortSessions(student?.sessions), [student?.sessions]);
  const knownTitles = useMemo(
    () => Array.from(new Set(bibleStudents.flatMap(s => (s.sessions || []).map(x => x.materialTitle)))),
    [bibleStudents],
  );

  const flash = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 4000);
  };

  if (!studentsLoaded) {
    return <div className="empty-state">Loading student…</div>;
  }

  if (!student) {
    return (
      <div className="glass card empty-state" style={{ maxWidth: 520, margin: '40px auto' }}>
        <p style={{ marginBottom: 20 }}>This student couldn&apos;t be found. They may have been removed.</p>
        <Link href="/students" className="btn btn-outline">
          <ArrowLeft size={18} /> Back to students
        </Link>
      </div>
    );
  }

  const latest = sessions[0];
  const thisMonth = sessions.filter(s => s.date.startsWith(currentMonthStr())).length;
  const first = sessions[sessions.length - 1];
  const digits = (student.phoneNumber || '').replace(/\D/g, '');

  const handleRecord = async (draft: StudyDraft) => {
    const result = await recordStudy(student.id, draft);
    setRecording(false);
    flash(LOG_MESSAGE[result]);
  };

  const handleEdit = async (draft: StudyDraft) => {
    if (!editing) return;
    await updateStudySession(student.id, {
      ...editing,
      ...draft,
      date: editing.reportId ? editing.date : draft.date,
      notes: draft.notes?.trim() || undefined,
    });
    setEditing(null);
    flash('Study updated.');
  };

  return (
    <div style={{ maxWidth: 860, margin: '0 auto' }}>
      <header style={{ marginBottom: 28, display: 'flex', alignItems: 'flex-start', gap: 14 }}>
        <Link href="/students" className="icon-btn" aria-label="Back to students" style={{ border: '1px solid var(--border)', background: 'white' }}>
          <ArrowLeft size={20} />
        </Link>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ fontSize: '1.75rem', overflowWrap: 'anywhere' }}>{student.name}</h2>
          <div className="chip-row" style={{ marginTop: 8 }}>
            {(student.meetingDays || []).map(day => (
              <span key={day} className="chip soft">
                <CalendarDays size={13} /> {day === 'Custom' ? 'Flexible' : day}
              </span>
            ))}
          </div>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingDetails(true)}>
          <Pencil size={16} /> <span className="hide-mobile">Edit</span>
        </button>
      </header>

      {toast && (
        <div className="notice success animate-fade" role="status" style={{ marginBottom: 20 }}>
          {toast}
        </div>
      )}

      {/* Now studying */}
      <section className="glass card" style={{ padding: 28, marginBottom: 20, position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', inset: '0 0 auto 0', height: 4, background: 'linear-gradient(90deg, var(--primary), var(--accent))' }} />
        {latest ? (
          <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div style={{ width: 52, height: 52, borderRadius: 14, background: 'var(--secondary)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <BookOpen size={26} />
            </div>
            <div style={{ flex: 1, minWidth: 220 }}>
              <p style={{ fontSize: '0.75rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600 }}>
                Now studying · {materialLabel(latest.materialType)}
              </p>
              <h3 style={{ fontSize: '1.375rem', margin: '4px 0 6px' }}>{latest.materialTitle}</h3>
              <p style={{ color: 'var(--text)' }}>
                Next time, start from <strong>{latest.unit !== 'Other' ? `${latest.unit} ` : ''}{latest.stop}</strong>
              </p>
              <p className="field-hint">Last studied {formatDate(latest.date)}</p>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => setRecording(true)}>
              <Plus size={18} /> Record study
            </button>
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '8px 0' }}>
            <NotebookPen size={36} color="var(--primary)" style={{ marginBottom: 12 }} />
            <h3 style={{ marginBottom: 6 }}>No studies recorded yet</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: 18, maxWidth: 420, marginInline: 'auto' }}>
              Each time you study with {student.name.split(' ')[0]}, record what you studied and where you started and stopped.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => setRecording(true)}>
              <Plus size={18} /> Record first study
            </button>
          </div>
        )}
      </section>

      {/* Contact + stats */}
      <div className="grid-responsive-1-1" style={{ marginBottom: 20 }}>
        <section className="glass card" style={{ padding: 24, margin: 0 }}>
          <h4 style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
            <User size={18} color="var(--primary)" /> Contact
          </h4>
          {student.phoneNumber ? (
            <>
              <p style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: 14 }}>{student.phoneNumber}</p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <a href={`tel:${student.phoneNumber}`} className="btn btn-outline btn-sm" style={{ flex: 1 }}>
                  <Phone size={16} /> Call
                </a>
                {student.isWhatsApp && digits && (
                  <a href={`https://wa.me/${digits}`} target="_blank" rel="noreferrer" className="btn btn-sm" style={{ flex: 1, background: '#25D366', color: 'white' }}>
                    <MessageSquare size={16} /> WhatsApp
                  </a>
                )}
              </div>
            </>
          ) : (
            <p style={{ color: 'var(--text-muted)' }}>
              No phone number yet.{' '}
              <button type="button" onClick={() => setEditingDetails(true)} style={{ background: 'none', color: 'var(--primary)', fontWeight: 600 }}>
                Add one
              </button>
            </p>
          )}
        </section>

        <section className="glass card" style={{ padding: 24, margin: 0 }}>
          <h4 style={{ marginBottom: 14 }}>Progress</h4>
          <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <div className="stat"><span>Studies</span><strong>{sessions.length}</strong></div>
            <div className="stat"><span>This month</span><strong>{thisMonth}</strong></div>
            <div className="stat"><span>Since</span><strong style={{ fontSize: '0.95rem' }}>{first ? monthLabel(first.date.slice(0, 7), 'short') : '—'}</strong></div>
          </div>
        </section>
      </div>

      {/* History */}
      <section className="glass card" style={{ padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h4>Study history</h4>
          {sessions.length > 0 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRecording(true)}>
              <Plus size={16} /> Add
            </button>
          )}
        </div>
        {sessions.length === 0 ? (
          <p className="empty-state" style={{ padding: 24 }}>Your studies will be listed here.</p>
        ) : (
          <ol style={{ listStyle: 'none', display: 'flex', flexDirection: 'column' }}>
            {sessions.map((s, i) => (
              <li key={s.id} style={{ display: 'flex', gap: 14, padding: '14px 0', borderTop: i ? '1px solid var(--border)' : 'none' }}>
                <div style={{ width: 54, flexShrink: 0, textAlign: 'center' }}>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, lineHeight: 1 }}>{Number(s.date.slice(8, 10))}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{monthLabel(s.date.slice(0, 7), 'short')}</div>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                    {s.materialTitle} <span className="chip soft" style={{ padding: '2px 8px', fontSize: '0.6875rem', marginLeft: 4 }}>{materialLabel(s.materialType)}</span>
                  </p>
                  <p style={{ color: 'var(--text)', marginTop: 2 }}>{formatRange(s)}</p>
                  {s.notes && <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: 4, whiteSpace: 'pre-wrap' }}>{s.notes}</p>}
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-start' }}>
                  <button type="button" className="icon-btn" onClick={() => setEditing(s)} aria-label={`Edit study on ${formatDate(s.date)}`}>
                    <Pencil size={16} />
                  </button>
                  <button type="button" className="icon-btn danger" onClick={() => setConfirmDeleteSession(s)} aria-label={`Delete study on ${formatDate(s.date)}`}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div style={{ textAlign: 'center', marginTop: 8 }}>
        <button type="button" onClick={() => setConfirmDeleteStudent(true)} style={{ background: 'none', color: '#b91c1c', fontSize: '0.875rem', fontWeight: 600 }}>
          Remove {student.name.split(' ')[0]} from my students
        </button>
      </div>

      {recording && (
        <StudyModal
          student={student}
          withDate
          knownTitles={knownTitles}
          footnote="This also adds the study to your daily log for that day."
          onCancel={() => setRecording(false)}
          onSave={handleRecord}
        />
      )}

      {editing && (
        <StudyModal
          student={student}
          withDate
          dateLocked={!!editing.reportId}
          knownTitles={knownTitles}
          title="Edit study"
          saveLabel="Save changes"
          initial={{ ...editing, notes: editing.notes ?? '' }}
          onCancel={() => setEditing(null)}
          onSave={handleEdit}
        />
      )}

      {editingDetails && (
        <StudentFormModal
          initial={{ name: student.name, meetingDays: student.meetingDays || [], phoneNumber: student.phoneNumber || '', isWhatsApp: !!student.isWhatsApp }}
          onCancel={() => setEditingDetails(false)}
          onSave={async fields => {
            await updateBibleStudent(student.id, fields);
            setEditingDetails(false);
            flash('Details saved.');
          }}
        />
      )}

      {confirmDeleteSession && (
        <ConfirmDialog
          title="Delete this study?"
          body={`${confirmDeleteSession.materialTitle}, ${formatRange(confirmDeleteSession)} on ${formatDate(confirmDeleteSession.date)}. If it was the only study with ${student.name.split(' ')[0]} on that day's log, they'll be taken off that log too.`}
          confirmLabel="Delete"
          onCancel={() => setConfirmDeleteSession(null)}
          onConfirm={async () => {
            await deleteStudySession(student.id, confirmDeleteSession.id);
            setConfirmDeleteSession(null);
            flash('Study deleted.');
          }}
        />
      )}

      {confirmDeleteStudent && (
        <ConfirmDialog
          title={`Remove ${student.name}?`}
          body={`Their details and study history will be deleted. ${deleteImpact(student.id, reports, isMonthLocked) || 'Reports you’ve already sent keep the numbers you sent.'}`}
          confirmLabel="Remove"
          onCancel={() => setConfirmDeleteStudent(false)}
          onConfirm={async () => {
            await deleteBibleStudent(student.id);
            router.push('/students');
          }}
        />
      )}
    </div>
  );
}

function ConfirmDialog({ title, body, confirmLabel, onCancel, onConfirm }: {
  title: string; body: string; confirmLabel: string; onCancel: () => void; onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <div className="modal-backdrop animate-fade" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="glass card modal" style={{ maxWidth: 400, textAlign: 'center' }}>
        <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#fee2e2', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 18px' }}>
          <Trash2 size={26} />
        </div>
        <h3 id="confirm-title" style={{ marginBottom: 10 }}>{title}</h3>
        <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>{body}</p>
        {error && <div className="notice error" style={{ marginBottom: 16 }}>{error}</div>}
        <div style={{ display: 'flex', gap: 12 }}>
          <button type="button" onClick={onCancel} className="btn btn-outline" style={{ flex: 1 }}>Cancel</button>
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: 1, backgroundColor: '#ef4444' }}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
              } catch (err) {
                setError((err as Error).message);
                setBusy(false);
              }
            }}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function StudentPage() {
  return (
    <LayoutWrapper>
      <Suspense fallback={<div className="empty-state">Loading student…</div>}>
        <StudentDetails />
      </Suspense>
    </LayoutWrapper>
  );
}
