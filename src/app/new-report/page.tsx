'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, BookOpen, CalendarDays, Check, Clock, FileText, Lock, Pencil, Plus, UserPlus, Users, X } from 'lucide-react';
import AppShell, { ScreenLoader } from '@/components/shell/AppShell';
import PageHeader from '@/components/ui/PageHeader';
import Notice from '@/components/ui/Notice';
import Stepper from '@/components/ui/Stepper';
import MonthSwitcher from '@/components/ui/MonthSwitcher';
import Modal from '@/components/ui/Modal';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import StudyModal from '@/components/StudyModal';
import { useApp, type StudyDraft } from '@/context/AppContext';
import type { BibleStudent } from '@/lib/types';
import { addMonths, currentMonthStr, formatDate, monthLabel, parseDateStr, toDateStr, todayStr } from '@/lib/dates';
import { formatRange } from '@/lib/study';
import { isPioneerRole } from '@/lib/reportTotals';

type Num = number | '';

interface FormState {
  date: string;
  attendance: boolean;
  attendanceCount: Num;
  hours: Num;
  returnVisits: Num;
  bibleStudies: Num;
  publications: Num;
}

/** The date to start on: today, or the last day of a past month passed as ?month=YYYY-MM. */
function startDate(month: string | null) {
  const today = todayStr();
  if (!month || !/^\d{4}-\d{2}$/.test(month) || month >= currentMonthStr()) return today;
  const lastDay = parseDateStr(`${addMonths(month, 1)}-01`);
  lastDay.setDate(0);
  return toDateStr(lastDay);
}

const blankForm = (date: string): FormState => ({
  date,
  attendance: true,
  attendanceCount: '',
  hours: '',
  returnVisits: '',
  bibleStudies: '',
  publications: '',
});

function NewReportContent() {
  const {
    user, reports, reportsLoaded, addReport, updateReport, bibleStudents, addBibleStudent, sentMonths, syncLogSessions,
  } = useApp();
  const router = useRouter();
  const toast = useToast();
  const params = useSearchParams();
  const editId = params.get('edit');

  const today = todayStr();
  const yesterday = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toDateStr(d);
  }, []);

  const [form, setForm] = useState<FormState>(() => blankForm(startDate(params.get('month'))));
  /** studentId → what was studied (null: selected on an older log, before details were recorded). */
  const [studies, setStudies] = useState<Record<string, StudyDraft | null>>({});
  const [studyFor, setStudyFor] = useState<BibleStudent | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [addingStudent, setAddingStudent] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [summaryMode, setSummaryMode] = useState(true);
  const [loadedEdit, setLoadedEdit] = useState<string | null>(null);

  const month = form.date.slice(0, 7);
  const isPastMonth = month < currentMonthStr();
  const isMonthSent = sentMonths.includes(month);
  const monthHasLogs = reports.some(r => r.date.startsWith(month));
  const editing = editId ? reports.find(r => r.id === editId) : undefined;
  const existingForDate = !editId ? reports.find(r => r.date === form.date) : undefined;
  const pioneer = isPioneerRole(user?.role);
  const selectedIds = Object.keys(studies);

  const knownTitles = useMemo(
    () => Array.from(new Set(bibleStudents.flatMap(s => (s.sessions || []).map(x => x.materialTitle)))),
    [bibleStudents],
  );

  // Load the log being edited, including who was studied with and what.
  useEffect(() => {
    if (!reportsLoaded || !editing || loadedEdit === editing.id) return;
    setForm({
      date: editing.date,
      attendance: !!editing.attendance,
      attendanceCount: editing.attendanceCount || '',
      hours: editing.hours || '',
      returnVisits: editing.returnVisits || '',
      bibleStudies: editing.bibleStudies || '',
      publications: editing.publications || '',
    });
    const loaded: Record<string, StudyDraft | null> = {};
    Object.keys(editing.studentStudyCounts || {}).forEach(studentId => {
      const session = bibleStudents.find(s => s.id === studentId)?.sessions?.find(x => x.reportId === editing.id);
      loaded[studentId] = session ? { ...session, notes: session.notes ?? '' } : null;
    });
    setStudies(loaded);
    setLoadedEdit(editing.id);
  }, [reportsLoaded, editing, bibleStudents, loadedEdit]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setError('');
  };

  const removeStudy = (studentId: string) =>
    setStudies(prev => {
      const next = { ...prev };
      delete next[studentId];
      return next;
    });

  const reportsHref = (m: string) => (m === currentMonthStr() ? '/field-service-report' : `/field-service-report?month=${m}`);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newStudentName.trim();
    if (!name) return;
    try {
      const id = await addBibleStudent({ name, meetingDays: [], phoneNumber: '', isWhatsApp: false });
      setNewStudentName('');
      setAddingStudent(false);
      if (id) setStudyFor({ id, name, userId: '', meetingDays: [], sessions: [], createdAt: null });
    } catch (err) {
      setError(`Couldn't add the student: ${(err as Error).message}`);
      setAddingStudent(false);
    }
  };

  // ── Past month without logs: monthly totals → preview & send ──────────────
  const handleGoToPreview = (e: React.FormEvent) => {
    e.preventDefault();
    const q = new URLSearchParams({
      month,
      attendanceCount: String(Number(form.attendanceCount) || 0),
      hours: String(Number(form.hours) || 0),
      rvs: String(Number(form.returnVisits) || 0),
      studies: String(Number(form.bibleStudies) || 0),
      pubs: String(Number(form.publications) || 0),
    });
    router.push(`/new-report/preview?${q.toString()}`);
  };

  // ── Daily log ─────────────────────────────────────────────────────────────
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (existingForDate) return setError('You already logged this day. Edit that entry instead.');
    if (form.date > today) return setError("You can't log a day in the future.");
    setSaving(true);
    const studentStudyCounts = Object.fromEntries(selectedIds.map(id => [id, editing?.studentStudyCounts?.[id] || 1]));
    const went = form.attendance;
    const submission = {
      date: form.date,
      attendance: went,
      attendanceCount: went ? 1 : 0,
      hours: went && pioneer ? Number(form.hours) || 0 : 0,
      returnVisits: went ? Number(form.returnVisits) || 0 : 0,
      bibleStudies: went ? selectedIds.length : 0,
      publications: went && pioneer ? Number(form.publications) || 0 : 0,
      studentStudyCounts: went ? studentStudyCounts : {},
    };
    try {
      let reportId = editId;
      if (editId) await updateReport(editId, submission);
      else reportId = (await addReport(submission)).id;
      if (reportId) await syncLogSessions(reportId, form.date, went ? studies : {});
      toast(editId ? 'Changes saved' : `${form.date === today ? 'Today' : formatDate(form.date, false)} is logged`);
      router.push(reportsHref(month));
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  if (!reportsLoaded) return <ScreenLoader />;

  if (editId && !editing) {
    return (
      <div className="page page-narrow">
        <div className="card">
          <EmptyState
            icon={<FileText size={26} />}
            title="That entry couldn't be found"
            action={<Link href="/field-service-report" className="btn btn-primary">View reports</Link>}
          >
            It may have been deleted.
          </EmptyState>
        </div>
      </div>
    );
  }

  // ── Month already sent ────────────────────────────────────────────────────
  if (isMonthSent) {
    return (
      <div className="page page-narrow">
        <PageHeader back={{ href: reportsHref(month), label: 'Reports' }} title={editId ? 'Edit entry' : 'Log activity'} />
        <div className="card">
          <EmptyState
            icon={<Lock size={26} />}
            title={`${monthLabel(month)} is already sent`}
            action={
              <div className="row row-wrap" style={{ justifyContent: 'center', gap: 10 }}>
                {!editId && (
                  <button type="button" onClick={() => set('date', today)} className="btn btn-secondary">
                    Log today instead
                  </button>
                )}
                <Link href={reportsHref(month)} className="btn btn-primary">
                  View report
                </Link>
              </div>
            }
          >
            Sent months are locked so their numbers stay as you sent them. To correct it, reopen the month on the report page, then send the corrected report.
          </EmptyState>
        </div>
      </div>
    );
  }

  // ── Past month with no logs: monthly totals ───────────────────────────────
  if (isPastMonth && !editId && !monthHasLogs && summaryMode) {
    return (
      <div className="page page-narrow">
        <PageHeader
          back={{ href: reportsHref(month), label: 'Reports' }}
          title="Past month report"
          subtitle="Enter the totals for a month you didn't log day by day."
        />
        <form onSubmit={handleGoToPreview} className="card card-pad-lg fade-in" noValidate>
          <Notice tone="info" className="mb-3">
            No daily logs for <strong>{monthLabel(month)}</strong>, so enter the month&apos;s totals. Next you&apos;ll review them and send them.{' '}
            <button type="button" className="link-btn" style={{ color: 'inherit' }} onClick={() => setSummaryMode(false)}>
              Log just {formatDate(form.date, false)} instead
            </button>
          </Notice>

          <div className="field">
            <span className="label">Month</span>
            <MonthSwitcher month={month} onChange={m => set('date', startDate(m))} />
          </div>

          <div className="field-row mt-2">
            <Stepper label="Days in ministry" icon={<CalendarDays size={16} />} value={form.attendanceCount} onChange={v => set('attendanceCount', v)} max={31} />
            {pioneer && <Stepper label="Hours" icon={<Clock size={16} />} value={form.hours} onChange={v => set('hours', v)} step={1} />}
            <Stepper label="Return visits" icon={<Users size={16} />} value={form.returnVisits} onChange={v => set('returnVisits', v)} />
            <Stepper label="Bible studies" icon={<BookOpen size={16} />} value={form.bibleStudies} onChange={v => set('bibleStudies', v)} />
            {pioneer && <Stepper label="Publications" icon={<FileText size={16} />} value={form.publications} onChange={v => set('publications', v)} />}
          </div>

          <div className="form-actions form-actions-sticky">
            <Link href={reportsHref(month)} className="btn btn-secondary">Cancel</Link>
            <button type="submit" className="btn btn-primary">
              Review &amp; send <ArrowRight size={18} />
            </button>
          </div>
        </form>
      </div>
    );
  }

  // ── Daily log form ────────────────────────────────────────────────────────
  return (
    <div className="page page-narrow">
      <PageHeader
        back={editId ? { href: reportsHref(month), label: 'Reports' } : undefined}
        title={editId ? 'Edit entry' : 'Log activity'}
        subtitle={editId ? formatDate(form.date) : 'Record a day of ministry. It only takes a few seconds.'}
      />

      {error && <Notice tone="error" className="mb-2">{error}</Notice>}

      <form onSubmit={handleSave} className="stack" noValidate>
        <section className="card card-pad-lg">
          {/* Date */}
          <div className="field">
            <label htmlFor="log-date">Date</label>
            {!editId && (
              <div className="chip-row" style={{ marginBottom: 10 }}>
                <button type="button" className="chip" aria-pressed={form.date === today} onClick={() => set('date', today)}>
                  Today
                </button>
                <button type="button" className="chip" aria-pressed={form.date === yesterday} onClick={() => set('date', yesterday)}>
                  Yesterday
                </button>
              </div>
            )}
            <input id="log-date" type="date" value={form.date} max={today} onChange={e => e.target.value && set('date', e.target.value)} disabled={!!editId} required />
            {editId && <p className="hint">To move this log to another day, delete it and log that day instead.</p>}
            {existingForDate ? (
              <Notice
                tone="warn"
                className="mt-1"
                actions={
                  <Link href={`/new-report?edit=${existingForDate.id}`} className="btn btn-secondary btn-sm">
                    <Pencil size={15} /> Edit that entry
                  </Link>
                }
              >
                You already logged {formatDate(form.date, false)}.
              </Notice>
            ) : isPastMonth && !editId ? (
              <p className="hint">
                Adding a day you missed in {monthLabel(month)}? Go ahead, then{' '}
                <Link href={`/new-report/preview?month=${month}`} className="link-btn">send that month&apos;s report</Link>.
              </p>
            ) : null}
          </div>

          {/* Attendance */}
          <label className="toggle-row mt-3" htmlFor="attendance">
            <span className="toggle-row-text">
              <strong>Shared in the ministry</strong>
              <span>{form.attendance ? 'Add what you did below.' : 'Turn on if you went out this day.'}</span>
            </span>
            <span className="switch">
              <input id="attendance" type="checkbox" checked={form.attendance} onChange={e => set('attendance', e.target.checked)} />
              <span className="slider" />
            </span>
          </label>

          {form.attendance && (
            <div className="field-row mt-3 fade-in">
              {pioneer && (
                <Stepper label="Hours" icon={<Clock size={16} />} value={form.hours} onChange={v => set('hours', v)} step={0.5} max={24} />
              )}
              <Stepper label="Return visits" icon={<Users size={16} />} value={form.returnVisits} onChange={v => set('returnVisits', v)} />
              {pioneer && (
                <Stepper label="Publications" icon={<FileText size={16} />} value={form.publications} onChange={v => set('publications', v)} />
              )}
            </div>
          )}
        </section>

        {form.attendance && (
          <section className="card card-pad-lg fade-in" aria-labelledby="studies-heading">
            <div className="card-header">
              <div>
                <h2 id="studies-heading" className="card-title">
                  <BookOpen size={18} /> Bible studies
                  {selectedIds.length > 0 && <span className="tag">{selectedIds.length}</span>}
                </h2>
                <p className="card-subtitle">Tap each student you studied with.</p>
              </div>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setAddingStudent(true)}>
                <UserPlus size={16} /> <span className="hide-mobile">New student</span>
                <span className="show-mobile">New</span>
              </button>
            </div>

            {bibleStudents.length > 0 ? (
              <div className="chip-row">
                {bibleStudents.map(student => {
                  const selected = student.id in studies;
                  return (
                    <button
                      key={student.id}
                      type="button"
                      className="chip"
                      aria-pressed={selected}
                      onClick={() => (selected ? removeStudy(student.id) : setStudyFor(student))}
                    >
                      {selected ? <Check size={15} /> : <Plus size={15} />}
                      {student.name}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm muted">No students yet. Add one with “New student”.</p>
            )}

            {selectedIds.length > 0 && (
              <ul className="stack-sm mt-2">
                {selectedIds.map(id => {
                  const student = bibleStudents.find(s => s.id === id);
                  const draft = studies[id];
                  return (
                    <li key={id} className="selected-study">
                      <BookOpen size={16} />
                      <span className="grow text-sm">
                        <strong>{student?.name ?? 'Student'}</strong>
                        <span className="muted">{draft ? ` · ${draft.materialTitle}, ${formatRange(draft)}` : ' · no details recorded'}</span>
                      </span>
                      {student && (
                        <button type="button" className="icon-btn" onClick={() => setStudyFor(student)} aria-label={`Edit study with ${student.name}`}>
                          <Pencil size={16} />
                        </button>
                      )}
                      <button type="button" className="icon-btn danger" onClick={() => removeStudy(id)} aria-label={`Remove ${student?.name ?? 'student'}`}>
                        <X size={16} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        <div className="form-actions form-actions-sticky" style={{ marginTop: 4 }}>
          <Link href={reportsHref(month)} className="btn btn-secondary">Cancel</Link>
          <button type="submit" disabled={saving || !!existingForDate} className="btn btn-primary" style={{ minWidth: 160 }}>
            {saving && <span className="spinner spinner-sm" style={{ borderTopColor: '#fff' }} />}
            {saving ? 'Saving…' : editId ? 'Save changes' : 'Save log'}
          </button>
        </div>
      </form>

      {studyFor && (
        <StudyModal
          student={bibleStudents.find(s => s.id === studyFor.id) ?? studyFor}
          initial={studies[studyFor.id] ?? undefined}
          knownTitles={knownTitles}
          saveLabel={studyFor.id in studies ? 'Save' : 'Add to log'}
          onCancel={() => setStudyFor(null)}
          onSave={draft => {
            setStudies(prev => ({ ...prev, [studyFor.id]: { ...draft, date: form.date } }));
            setStudyFor(null);
          }}
        />
      )}

      {addingStudent && (
        <Modal
          title="New Bible student"
          subtitle="You can add their phone number and study days later."
          size="sm"
          onClose={() => setAddingStudent(false)}
          onSubmit={handleQuickAdd}
          footer={
            <>
              <button type="button" onClick={() => setAddingStudent(false)} className="btn btn-secondary">Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={!newStudentName.trim()}>Add student</button>
            </>
          }
        >
          <div className="field">
            <label htmlFor="quick-name">Name</label>
            <input id="quick-name" maxLength={200} value={newStudentName} onChange={e => setNewStudentName(e.target.value)} placeholder="Full name" autoComplete="off" data-autofocus />
          </div>
        </Modal>
      )}
    </div>
  );
}

export default function NewReportPage() {
  return (
    <AppShell>
      <Suspense fallback={<ScreenLoader />}>
        <NewReportContent />
      </Suspense>
    </AppShell>
  );
}
