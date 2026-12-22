'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, BookOpen, Check, MapPin, MessageCircle, Pencil, Phone, Trash2 } from 'lucide-react';
import AppShell, { ScreenLoader } from '@/components/shell/AppShell';
import PageHeader from '@/components/ui/PageHeader';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import EmptyState from '@/components/ui/EmptyState';
import Notice from '@/components/ui/Notice';
import { useToast } from '@/components/ui/Toast';
import ReturnVisitFormModal from '@/components/ReturnVisitFormModal';
import VisitModal from '@/components/VisitModal';
import DueStatus from '@/components/DueStatus';
import { useApp, type LogResult } from '@/context/AppContext';
import type { Visit } from '@/lib/types';
import { dueStatus, periodLabel, sortVisits } from '@/lib/returnVisits';
import { formatDate, monthLabel } from '@/lib/dates';

const VISIT_MESSAGE: Record<LogResult | 'not-counted', string> = {
  created: 'Visit saved, and a daily log created for that day',
  updated: "Visit saved and added to that day's log",
  locked: "Visit saved. That month was already sent, so its report wasn't changed",
  'not-counted': 'Visit saved',
};

function DayBadge({ date }: { date: string }) {
  return (
    <span className="date-badge">
      <strong>{Number(date.slice(8, 10))}</strong>
      <span>{monthLabel(date.slice(0, 7), 'short').split(' ')[0]}</span>
    </span>
  );
}

function ReturnVisitDetails() {
  const id = useSearchParams().get('id') || '';
  const router = useRouter();
  const toast = useToast();
  const { returnVisits, returnVisitsLoaded, bibleStudents, recordVisit, deleteVisit, updateReturnVisit, deleteReturnVisit, convertToStudent, isMonthLocked } = useApp();
  const rv = returnVisits.find(r => r.id === id);

  const [recording, setRecording] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmConvert, setConfirmConvert] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDeleteVisit, setConfirmDeleteVisit] = useState<Visit | null>(null);

  const visits = useMemo(() => sortVisits(rv?.visits), [rv?.visits]);

  if (!returnVisitsLoaded) return <ScreenLoader />;

  if (!rv) {
    return (
      <div className="page page-narrow">
        <div className="card">
          <EmptyState title="Return visit not found" action={<Link href="/return-visits" className="btn btn-primary">Back to return visits</Link>}>
            They may have been removed.
          </EmptyState>
        </div>
      </div>
    );
  }

  const firstName = rv.name.trim().split(/\s+/)[0];
  const status = dueStatus(rv);
  const student = rv.studentId ? bibleStudents.find(s => s.id === rv.studentId) : undefined;
  const digits = (rv.phoneNumber || '').replace(/\D/g, '');
  const countedVisitIsLocked = (v: Visit) => !!v.reportId && isMonthLocked(v.date);

  return (
    <div className="page" style={{ maxWidth: 920 }}>
      <PageHeader
        back={{ href: '/return-visits', label: 'Return visits' }}
        eyebrow="Return visit"
        title={rv.name}
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)}>
              <Pencil size={16} /> Edit details
            </button>
            {!student && (
              <button type="button" className="btn btn-primary" onClick={() => setRecording(true)}>
                <Check size={18} /> Record visit
              </button>
            )}
          </>
        }
      />

      {student && (
        <Notice
          tone="success"
          className="mb-3"
          inline
          title={`${firstName} is now a Bible student`}
          actions={
            <Link href={`/students/view?id=${encodeURIComponent(student.id)}`} className="btn btn-secondary btn-sm">
              Open student <ArrowRight size={15} />
            </Link>
          }
        >
          Their return visit history is kept here.
        </Notice>
      )}

      <div className="split">
        <div className="stack">
          {!student && (
            <section className={`card card-pad-lg next-visit next-visit-${status.kind}`} aria-labelledby="next-heading">
              <p className="kicker" id="next-heading">Next visit</p>
              <p className="next-visit-when">{status.kind === 'later' ? formatDate(status.due) : status.text}</p>
              <p className="text-sm muted">
                {status.kind === 'overdue' ? `Was due ${formatDate(status.due)}` : status.kind === 'later' ? `In ${status.days} days` : formatDate(status.due)}
                {' · '}
                you visit {periodLabel(rv.intervalDays)}
              </p>
              <div className="row row-wrap mt-3" style={{ gap: 10 }}>
                <button type="button" className={`btn ${status.kind === 'overdue' ? 'btn-danger' : 'btn-primary'}`} onClick={() => setRecording(true)}>
                  <Check size={18} /> Record visit
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setEditing(true)}>
                  Change how often
                </button>
              </div>
            </section>
          )}

          <section aria-labelledby="history-heading">
            <h2 id="history-heading" className="section-title">
              Visits
              {visits.length > 0 && <span className="muted text-sm" style={{ fontWeight: 500 }}>{visits.length}</span>}
            </h2>
            <div className="card card-flush">
              <ol className="list">
                {visits.map(v => (
                  <li key={v.id} className="list-item list-item-top">
                    <DayBadge date={v.date} />
                    <div className="list-item-body">
                      <p className="list-item-title">
                        {formatDate(v.date)}
                        {v.reportId && <span className="tag tag-neutral" style={{ marginLeft: 8 }}>In your log</span>}
                      </p>
                      {v.notes ? (
                        <p className="text-sm mt-1" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: 'var(--text-2)' }}>{v.notes}</p>
                      ) : (
                        <p className="list-item-meta">No notes</p>
                      )}
                    </div>
                    <div className="list-item-actions">
                      <button type="button" className="icon-btn danger" onClick={() => setConfirmDeleteVisit(v)} aria-label={`Delete visit on ${formatDate(v.date)}`}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </li>
                ))}
                <li className="list-item list-item-top">
                  <DayBadge date={rv.metOn} />
                  <div className="list-item-body">
                    <p className="list-item-title">First met</p>
                    <p className="list-item-meta">{formatDate(rv.metOn)}</p>
                  </div>
                </li>
              </ol>
            </div>
          </section>
        </div>

        <aside className="stack">
          {!student && (
            <section className="card card-pad">
              <h2 className="card-title">Studying with {firstName}?</h2>
              <p className="text-sm muted mt-1">
                Make them a Bible student to record your studies. Their name and phone number come with them, and this history stays.
              </p>
              <button type="button" className="btn btn-secondary btn-block mt-2" onClick={() => setConfirmConvert(true)}>
                <BookOpen size={16} /> Make a Bible student
              </button>
            </section>
          )}

          <section className="card card-pad">
            <h2 className="card-title mb-2">Contact</h2>
            {rv.address && (
              <p className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                <MapPin size={16} className="muted" style={{ flexShrink: 0, marginTop: 3 }} />
                <span style={{ overflowWrap: 'anywhere' }}>{rv.address}</span>
              </p>
            )}
            {rv.phoneNumber && (
              <>
                <p className="strong mt-2" style={{ fontSize: '1.0625rem', overflowWrap: 'anywhere' }}>{rv.phoneNumber}</p>
                <div className="row mt-2" style={{ gap: 10 }}>
                  <a href={`tel:${rv.phoneNumber}`} className="btn btn-secondary btn-sm grow">
                    <Phone size={16} /> Call
                  </a>
                  {rv.isWhatsApp && digits && (
                    <a href={`https://wa.me/${digits}`} target="_blank" rel="noreferrer" className="btn btn-whatsapp btn-sm grow">
                      <MessageCircle size={16} /> WhatsApp
                    </a>
                  )}
                </div>
              </>
            )}
            {!rv.address && !rv.phoneNumber && (
              <p className="text-sm muted">
                No address or phone number yet.{' '}
                <button type="button" className="link-btn" onClick={() => setEditing(true)}>Add them</button>
              </p>
            )}
          </section>

          {rv.notes && (
            <section className="card card-pad">
              <h2 className="card-title mb-2">Notes</h2>
              <p className="text-sm" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: 'var(--text-2)' }}>{rv.notes}</p>
            </section>
          )}

          <button type="button" className="btn btn-danger-ghost btn-sm" style={{ alignSelf: 'center' }} onClick={() => setConfirmDelete(true)}>
            <Trash2 size={15} /> Remove {firstName}
          </button>
        </aside>
      </div>

      {recording && (
        <VisitModal
          returnVisit={rv}
          onCancel={() => setRecording(false)}
          onSave={async draft => {
            const result = await recordVisit(rv.id, draft);
            setRecording(false);
            toast(VISIT_MESSAGE[result], result === 'locked' ? 'info' : 'success');
          }}
        />
      )}

      {editing && (
        <ReturnVisitFormModal
          initial={{
            name: rv.name,
            metOn: rv.metOn,
            intervalDays: rv.intervalDays,
            address: rv.address || '',
            phoneNumber: rv.phoneNumber || '',
            isWhatsApp: !!rv.isWhatsApp,
            notes: rv.notes || '',
          }}
          onCancel={() => setEditing(false)}
          onSave={async fields => {
            await updateReturnVisit(rv.id, fields);
            setEditing(false);
            toast('Details saved');
          }}
        />
      )}

      {confirmDeleteVisit && (
        <ConfirmDialog
          title="Delete this visit?"
          body={
            countedVisitIsLocked(confirmDeleteVisit)
              ? `The visit on ${formatDate(confirmDeleteVisit.date)} will be removed from ${firstName}'s history. That month's report was already sent, so it stays as it is.`
              : confirmDeleteVisit.reportId
                ? `The visit on ${formatDate(confirmDeleteVisit.date)} will be removed, and that day's log will have 1 return visit fewer.`
                : `The visit on ${formatDate(confirmDeleteVisit.date)} will be removed from ${firstName}'s history.`
          }
          confirmLabel="Delete visit"
          onCancel={() => setConfirmDeleteVisit(null)}
          onConfirm={async () => {
            await deleteVisit(rv.id, confirmDeleteVisit.id);
            setConfirmDeleteVisit(null);
            toast('Visit deleted');
          }}
        />
      )}

      {confirmConvert && (
        <ConfirmDialog
          tone="brand"
          icon={<BookOpen size={24} />}
          title={`Make ${firstName} a Bible student?`}
          body={`${rv.name} moves from your return visits to your Bible students, where you can record your studies. Their return visit history stays with them.`}
          confirmLabel="Make a Bible student"
          onCancel={() => setConfirmConvert(false)}
          onConfirm={async () => {
            const studentId = await convertToStudent(rv.id);
            toast(`${firstName} is now a Bible student`);
            router.push(`/students/view?id=${encodeURIComponent(studentId)}`);
          }}
        />
      )}

      {confirmDelete && (
        <ConfirmDialog
          title={`Remove ${rv.name}?`}
          body={`Their details and visit history will be deleted. This can't be undone. Visits already counted in your daily logs stay counted there.${student ? ' Their Bible student page is not affected.' : ''}`}
          confirmLabel="Remove"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            await deleteReturnVisit(rv.id);
            toast(`${rv.name} removed`);
            router.push('/return-visits');
          }}
        />
      )}
    </div>
  );
}

export default function ReturnVisitPage() {
  return (
    <AppShell>
      <Suspense fallback={<ScreenLoader />}>
        <ReturnVisitDetails />
      </Suspense>
    </AppShell>
  );
}
