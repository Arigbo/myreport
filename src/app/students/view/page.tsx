'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronRight, DoorOpen, MessageCircle, Pencil, Phone, Plus, Trash2 } from 'lucide-react';
import AppShell, { ScreenLoader } from '@/components/shell/AppShell';
import PageHeader from '@/components/ui/PageHeader';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import EmptyState from '@/components/ui/EmptyState';
import Notice from '@/components/ui/Notice';
import { useToast } from '@/components/ui/Toast';
import StudyModal from '@/components/StudyModal';
import StudentFormModal from '@/components/StudentFormModal';
import { useApp, type LogResult, type StudyDraft } from '@/context/AppContext';
import type { StudySession } from '@/lib/types';
import { formatRange, materialLabel, sortSessions } from '@/lib/study';
import { currentMonthStr, formatDate, monthLabel } from '@/lib/dates';
import { deleteImpact } from '@/lib/students';

const LOG_MESSAGE: Record<LogResult, string> = {
  created: 'Study saved and a daily log created for that day',
  updated: "Study saved and added to that day's log",
  locked: "Study saved. That month was already sent, so its report wasn't changed",
};

function StudentDetails() {
  const id = useSearchParams().get('id') || '';
  const router = useRouter();
  const toast = useToast();
  const {
    bibleStudents, studentsLoaded, recordStudy, updateStudySession, deleteStudySession, updateBibleStudent, deleteBibleStudent,
    reports, isMonthLocked, returnVisits,
  } = useApp();
  const student = bibleStudents.find(s => s.id === id);
  const pastVisit = returnVisits.find(rv => rv.studentId === id);

  const [recording, setRecording] = useState(false);
  const [editing, setEditing] = useState<StudySession | null>(null);
  const [editingDetails, setEditingDetails] = useState(false);
  const [confirmDeleteSession, setConfirmDeleteSession] = useState<StudySession | null>(null);
  const [confirmDeleteStudent, setConfirmDeleteStudent] = useState(false);

  const sessions = useMemo(() => sortSessions(student?.sessions), [student?.sessions]);
  const knownTitles = useMemo(
    () => Array.from(new Set(bibleStudents.flatMap(s => (s.sessions || []).map(x => x.materialTitle)))),
    [bibleStudents],
  );

  if (!studentsLoaded) return <ScreenLoader />;

  if (!student) {
    return (
      <div className="page page-narrow">
        <div className="card">
          <EmptyState
            title="Student not found"
            action={<Link href="/students" className="btn btn-primary">Back to students</Link>}
          >
            They may have been removed.
          </EmptyState>
        </div>
      </div>
    );
  }

  const firstName = student.name.trim().split(/\s+/)[0];
  const latest = sessions[0];
  const thisMonth = sessions.filter(s => s.date.startsWith(currentMonthStr())).length;
  const first = sessions[sessions.length - 1];
  const digits = (student.phoneNumber || '').replace(/\D/g, '');
  const days = (student.meetingDays || []).map(d => (d === 'Custom' ? 'Flexible' : d));
  const impact = deleteImpact(student.id, reports, isMonthLocked);

  const handleRecord = async (draft: StudyDraft) => {
    const result = await recordStudy(student.id, draft);
    setRecording(false);
    toast(LOG_MESSAGE[result], result === 'locked' ? 'info' : 'success');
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
    toast('Study updated');
  };

  return (
    <div className="page" style={{ maxWidth: 920 }}>
      <PageHeader
        back={{ href: '/students', label: 'Bible students' }}
        eyebrow="Bible student"
        title={student.name}
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setEditingDetails(true)}>
              <Pencil size={16} /> Edit details
            </button>
            {latest && (
              <button type="button" className="btn btn-primary" onClick={() => setRecording(true)}>
                <Plus size={18} /> Record study
              </button>
            )}
          </>
        }
      />

      <div className="split">
        <div className="stack">
          {/* Where to pick up */}
          <section className="card card-pad-lg now-studying" aria-labelledby="now-heading">
            {latest ? (
              <div>
                <p className="kicker kicker-accent">Now studying · {materialLabel(latest.materialType)}</p>
                <h2 id="now-heading" style={{ fontSize: 'clamp(1.5rem, 1.25rem + 1vw, 1.875rem)', letterSpacing: '-0.03em', marginTop: 10, overflowWrap: 'anywhere' }}>
                  {latest.materialTitle}
                </h2>
                <p className="mt-2" style={{ fontSize: '1.0625rem' }}>
                  <span className="serif" style={{ fontSize: '1.25rem' }}>Next time, start from</span>{' '}
                  <strong>
                    {latest.unit !== 'Other' ? `${latest.unit} ` : ''}
                    {latest.stop}
                  </strong>
                </p>
                <p className="hint">Last studied {formatDate(latest.date)}</p>
              </div>
            ) : (
              <EmptyState
                title="No studies recorded yet"
                action={
                  <button type="button" className="btn btn-primary" onClick={() => setRecording(true)}>
                    <Plus size={18} /> Record first study
                  </button>
                }
              >
                Each time you study with {firstName}, record what you studied and where you stopped.
              </EmptyState>
            )}
          </section>

          {/* History */}
          <section aria-labelledby="history-heading">
            <h2 id="history-heading" className="section-title">
              Study history
              {sessions.length > 0 && <span className="muted text-sm" style={{ fontWeight: 500 }}>{sessions.length}</span>}
            </h2>
            <div className="card card-flush">
              {sessions.length === 0 ? (
                <p className="empty-state">Your studies with {firstName} will be listed here.</p>
              ) : (
                <ol className="list">
                  {sessions.map(s => (
                    <li key={s.id} className="list-item list-item-top">
                      <span className="date-badge">
                        <strong>{Number(s.date.slice(8, 10))}</strong>
                        <span>{monthLabel(s.date.slice(0, 7), 'short').split(' ')[0]}</span>
                      </span>
                      <div className="list-item-body">
                        <p className="list-item-title" style={{ overflowWrap: 'anywhere' }}>
                          {s.materialTitle} <span className="tag tag-neutral">{materialLabel(s.materialType)}</span>
                        </p>
                        <p className="list-item-meta">{formatRange(s)}</p>
                        {s.notes && <p className="text-sm muted mt-1" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{s.notes}</p>}
                      </div>
                      <div className="list-item-actions">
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
            </div>
          </section>
        </div>

        <aside className="stack">
          <section className="card card-pad">
            <h2 className="card-title mb-2">Progress</h2>
            <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
              <div className="stat">
                <span className="stat-label">Studies</span>
                <div className="stat-value">{sessions.length}</div>
              </div>
              <div className="stat">
                <span className="stat-label">This month</span>
                <div className="stat-value">{thisMonth}</div>
              </div>
              <div className="stat">
                <span className="stat-label">Since</span>
                <div className="stat-value stat-value-sm">{first ? monthLabel(first.date.slice(0, 7), 'short') : '—'}</div>
              </div>
            </div>
          </section>

          <section className="card card-pad">
            <h2 className="card-title mb-2">Contact</h2>
            {student.phoneNumber ? (
              <>
                <p className="strong" style={{ fontSize: '1.0625rem', overflowWrap: 'anywhere' }}>{student.phoneNumber}</p>
                <div className="row mt-2" style={{ gap: 10 }}>
                  <a href={`tel:${student.phoneNumber}`} className="btn btn-secondary btn-sm grow">
                    <Phone size={16} /> Call
                  </a>
                  {student.isWhatsApp && digits && (
                    <a href={`https://wa.me/${digits}`} target="_blank" rel="noreferrer" className="btn btn-whatsapp btn-sm grow">
                      <MessageCircle size={16} /> WhatsApp
                    </a>
                  )}
                </div>
              </>
            ) : (
              <p className="text-sm muted">
                No phone number yet.{' '}
                <button type="button" className="link-btn" onClick={() => setEditingDetails(true)}>Add one</button>
              </p>
            )}
          </section>

          <section className="card card-pad">
            <h2 className="card-title mb-2">Study days</h2>
            {days.length ? (
              <div className="chip-row">
                {days.map(d => (
                  <span key={d} className="tag">{d}</span>
                ))}
              </div>
            ) : (
              <p className="text-sm muted">
                Not set.{' '}
                <button type="button" className="link-btn" onClick={() => setEditingDetails(true)}>Choose days</button>{' '}
                to see {firstName} on your dashboard on those days.
              </p>
            )}
          </section>

          {pastVisit && (
            <Link href={`/return-visits/view?id=${encodeURIComponent(pastVisit.id)}`} className="card card-pad row" style={{ gap: 12 }}>
              <DoorOpen size={18} className="muted" style={{ flexShrink: 0 }} />
              <span className="grow">
                <span className="card-title" style={{ display: 'block' }}>Was a return visit</span>
                <span className="text-sm muted">
                  First met {formatDate(pastVisit.metOn, false).replace(/^\w+, /, '')} · {(pastVisit.visits || []).length}{' '}
                  {(pastVisit.visits || []).length === 1 ? 'visit' : 'visits'}
                </span>
              </span>
              <ChevronRight size={18} className="muted" style={{ flexShrink: 0 }} />
            </Link>
          )}

          <button type="button" className="btn btn-danger-ghost btn-sm" style={{ alignSelf: 'center' }} onClick={() => setConfirmDeleteStudent(true)}>
            <Trash2 size={15} /> Remove {firstName}
          </button>
        </aside>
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
            toast('Details saved');
          }}
        />
      )}

      {confirmDeleteSession && (
        <ConfirmDialog
          title="Delete this study?"
          body={`${confirmDeleteSession.materialTitle}, ${formatRange(confirmDeleteSession)} on ${formatDate(confirmDeleteSession.date)}. If it was the only study with ${firstName} on that day's log, they'll be taken off that log too.`}
          confirmLabel="Delete study"
          onCancel={() => setConfirmDeleteSession(null)}
          onConfirm={async () => {
            await deleteStudySession(student.id, confirmDeleteSession.id);
            setConfirmDeleteSession(null);
            toast('Study deleted');
          }}
        />
      )}

      {confirmDeleteStudent && (
        <ConfirmDialog
          title={`Remove ${student.name}?`}
          body={
            <>
              Their details and study history{pastVisit ? ', and their return visit history,' : ''} will be deleted. This can&apos;t be undone.
              {impact ? <Notice tone="warn" className="mt-2">{impact}</Notice> : <span> Reports you&apos;ve already sent keep the numbers you sent.</span>}
            </>
          }
          confirmLabel="Remove student"
          onCancel={() => setConfirmDeleteStudent(false)}
          onConfirm={async () => {
            await deleteBibleStudent(student.id);
            toast(`${student.name} removed`);
            router.push('/students');
          }}
        />
      )}
    </div>
  );
}

export default function StudentPage() {
  return (
    <AppShell>
      <Suspense fallback={<ScreenLoader />}>
        <StudentDetails />
      </Suspense>
    </AppShell>
  );
}
