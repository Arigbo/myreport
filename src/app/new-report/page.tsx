'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle, ArrowRight, BookOpen, Calendar, CalendarDays, Check, CheckCircle2, Clock, FileText, Lock, Pencil,
  PlusCircle, Send, Users, X,
} from 'lucide-react';
import LayoutWrapper from '@/components/LayoutWrapper';
import StudyModal from '@/components/StudyModal';
import { useApp, type StudyDraft } from '@/context/AppContext';
import type { BibleStudent } from '@/lib/types';
import { currentMonthStr, formatDate, monthLabel, todayStr } from '@/lib/dates';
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

const blankForm = (): FormState => ({
  date: todayStr(),
  attendance: false,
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
  const editId = useSearchParams().get('edit');

  const today = todayStr();
  const [formData, setFormData] = useState<FormState>(blankForm);
  /** studentId → what was studied (null: selected on an older log, before details were recorded). */
  const [studies, setStudies] = useState<Record<string, StudyDraft | null>>({});
  const [studyFor, setStudyFor] = useState<BibleStudent | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAddingStudent, setIsAddingStudent] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [summaryMode, setSummaryMode] = useState(true);
  const [loadedEdit, setLoadedEdit] = useState<string | null>(null);

  const selectedMonth = formData.date.slice(0, 7);
  const isPastMonth = selectedMonth < currentMonthStr();
  const isMonthSent = sentMonths.includes(selectedMonth);
  const monthHasLogs = reports.some(r => r.date.startsWith(selectedMonth));
  const existingForDate = !editId ? reports.find(r => r.date === formData.date) : undefined;
  const editing = editId ? reports.find(r => r.id === editId) : undefined;
  const isPioneer = isPioneerRole(user?.role);
  const selectedIds = Object.keys(studies);

  const knownTitles = useMemo(
    () => Array.from(new Set(bibleStudents.flatMap(s => (s.sessions || []).map(x => x.materialTitle)))),
    [bibleStudents],
  );

  // Load the log being edited, including who was studied with and what.
  useEffect(() => {
    // Wait for students too, so who was studied with (and what) loads complete.
    if (!reportsLoaded || !editing || loadedEdit === editing.id) return;
    setFormData({
      date: editing.date,
      attendance: editing.attendance,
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

  const handleNumber = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value === '' ? '' : Number(value) }));
  };

  const setDate = (date: string) => {
    setFormData(prev => ({ ...prev, date }));
    setError('');
  };

  const removeStudy = (studentId: string) =>
    setStudies(prev => {
      const next = { ...prev };
      delete next[studentId];
      return next;
    });

  const handleQuickAdd = async () => {
    const name = newStudentName.trim();
    if (!name) return;
    try {
      const id = await addBibleStudent({ name, meetingDays: [], phoneNumber: '', isWhatsApp: false });
      setNewStudentName('');
      setIsAddingStudent(false);
      if (id) setStudyFor({ id, name, userId: '', meetingDays: [], sessions: [], createdAt: null });
    } catch (err) {
      setError('Failed to add student: ' + (err as Error).message);
    }
  };

  // ── Past month without logs: monthly totals → preview & send ──────────────
  const handleGoToPreview = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({
      month: selectedMonth,
      attendanceCount: String(Number(formData.attendanceCount) || 0),
      hours: String(Number(formData.hours) || 0),
      rvs: String(Number(formData.returnVisits) || 0),
      studies: String(Number(formData.bibleStudies) || 0),
      pubs: String(Number(formData.publications) || 0),
    });
    router.push(`/new-report/preview?${params.toString()}`);
  };

  // ── Daily log ─────────────────────────────────────────────────────────────
  const handleSubmitDaily = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (existingForDate) {
      setError('You already logged this day. Edit that entry instead.');
      return;
    }
    setIsSubmitting(true);
    const studentStudyCounts = Object.fromEntries(selectedIds.map(id => [id, editing?.studentStudyCounts?.[id] || 1]));
    const submission = {
      date: formData.date,
      attendance: formData.attendance,
      attendanceCount: formData.attendance ? 1 : 0,
      hours: formData.attendance ? Number(formData.hours) || 0 : 0,
      returnVisits: formData.attendance ? Number(formData.returnVisits) || 0 : 0,
      bibleStudies: formData.attendance ? selectedIds.length : 0,
      publications: formData.attendance ? Number(formData.publications) || 0 : 0,
      studentStudyCounts: formData.attendance ? studentStudyCounts : {},
    };
    try {
      let reportId = editId;
      if (editId) await updateReport(editId, submission);
      else reportId = (await addReport(submission)).id;
      if (reportId) await syncLogSessions(reportId, formData.date, formData.attendance ? studies : {});
      setIsSubmitted(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (editId && reportsLoaded && !editing) {
    return (
      <LayoutWrapper>
        <div className="glass card empty-state" style={{ maxWidth: 520, margin: '40px auto' }}>
          <p style={{ marginBottom: 20 }}>That entry couldn&apos;t be found. It may have been deleted.</p>
          <Link href="/field-service-report" className="btn btn-primary">View reports</Link>
        </div>
      </LayoutWrapper>
    );
  }

  // ── Month already sent ────────────────────────────────────────────────────
  if (isMonthSent) {
    return (
      <LayoutWrapper>
        <div style={{ maxWidth: '600px', margin: '0 auto' }}>
          <div className="glass card" style={{ padding: '48px 32px', textAlign: 'center' }}>
            <div style={{ width: '72px', height: '72px', borderRadius: '50%', backgroundColor: '#fef3c7', color: '#b45309', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
              <Lock size={34} />
            </div>
            <h3 style={{ marginBottom: '12px', fontSize: '1.5rem' }}>{monthLabel(selectedMonth)} is already sent</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '28px', lineHeight: '1.6' }}>
              You marked this month&apos;s report as sent, so it can&apos;t be changed. If you need to correct it, reopen the month on the Field Service Report page and send your overseer the corrected report.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              {!editId && (
                <button onClick={() => setDate(today)} className="btn btn-outline">Log today instead</button>
              )}
              <Link href="/field-service-report" className="btn btn-primary">View reports</Link>
            </div>
          </div>
        </div>
      </LayoutWrapper>
    );
  }

  // ── Saved ─────────────────────────────────────────────────────────────────
  if (isSubmitted) {
    return (
      <LayoutWrapper>
        <div style={{ maxWidth: '600px', margin: '0 auto' }}>
          <div className="glass card animate-fade" style={{ padding: '48px 32px', textAlign: 'center' }}>
            <div style={{ width: '72px', height: '72px', borderRadius: '50%', backgroundColor: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
              <CheckCircle2 size={34} />
            </div>
            <h3 style={{ marginBottom: '12px', fontSize: '1.5rem', color: '#065f46' }}>{editId ? 'Entry updated' : 'Daily log saved'}</h3>
            <p style={{ color: 'var(--text-muted)', margin: '0 auto 28px', lineHeight: '1.6', maxWidth: '420px' }}>
              Your activity for <strong>{formatDate(formData.date)}</strong> is saved. When the month ends, send your report to your overseer from the Field Service Report page.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              {!editId && (
                <button
                  onClick={() => {
                    setIsSubmitted(false);
                    setFormData(blankForm());
                    setStudies({});
                  }}
                  className="btn btn-outline"
                >
                  Log another day
                </button>
              )}
              <Link href="/field-service-report" className="btn btn-primary">View reports</Link>
            </div>
          </div>
        </div>
      </LayoutWrapper>
    );
  }

  // ── Past month with no logs: monthly totals ───────────────────────────────
  if (isPastMonth && !editId && !monthHasLogs && summaryMode) {
    return (
      <LayoutWrapper>
        <div style={{ maxWidth: '700px', margin: '0 auto' }}>
          <header style={{ marginBottom: '28px' }}>
            <h2 style={{ fontSize: '2rem' }}>Past month report</h2>
            <p style={{ color: 'var(--text-muted)' }}>Enter your totals for a month you didn&apos;t log day by day.</p>
          </header>

          <form onSubmit={handleGoToPreview} className="glass card animate-fade" style={{ padding: '32px' }}>
            <div className="notice success" style={{ marginBottom: '28px' }}>
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                You have no daily logs for <strong>{monthLabel(selectedMonth)}</strong>, so enter the month&apos;s totals. Next you&apos;ll review them and send them to your overseer.{' '}
                <button type="button" onClick={() => setSummaryMode(false)} style={{ background: 'none', color: 'inherit', textDecoration: 'underline', fontWeight: 600 }}>
                  Log just {formatDate(formData.date, false)} instead
                </button>
              </span>
            </div>

            <div className="form-group" style={{ marginBottom: '28px' }}>
              <label htmlFor="summary-date"><Calendar size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Month (pick any day in it)</label>
              <input id="summary-date" type="date" value={formData.date} max={today} onChange={e => setDate(e.target.value)} required />
              <p className="field-hint">Selected month: <strong>{monthLabel(selectedMonth)}</strong></p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginBottom: '28px' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label><CalendarDays size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Days in ministry</label>
                <input type="number" name="attendanceCount" value={formData.attendanceCount} onChange={handleNumber} min="0" max="31" placeholder="0" />
              </div>
              {isPioneer && (
                <div className="form-group" style={{ margin: 0 }}>
                  <label><Clock size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Total hours</label>
                  <input type="number" name="hours" value={formData.hours} onChange={handleNumber} min="0" step="0.5" placeholder="0" />
                </div>
              )}
              <div className="form-group" style={{ margin: 0 }}>
                <label><Users size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Return visits</label>
                <input type="number" name="returnVisits" value={formData.returnVisits} onChange={handleNumber} min="0" placeholder="0" />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label><BookOpen size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Bible studies</label>
                <input type="number" name="bibleStudies" value={formData.bibleStudies} onChange={handleNumber} min="0" placeholder="0" />
              </div>
              {isPioneer && (
                <div className="form-group" style={{ margin: 0 }}>
                  <label><FileText size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Publications</label>
                  <input type="number" name="publications" value={formData.publications} onChange={handleNumber} min="0" placeholder="0" />
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <Link href="/field-service-report" className="btn btn-outline">Cancel</Link>
              <button type="submit" className="btn btn-primary">
                Review & send <ArrowRight size={16} />
              </button>
            </div>
          </form>
        </div>
      </LayoutWrapper>
    );
  }

  // ── Daily log form ────────────────────────────────────────────────────────
  return (
    <LayoutWrapper>
      <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        <header style={{ marginBottom: '28px' }}>
          <h2 style={{ fontSize: '2rem' }}>{editId ? 'Edit entry' : 'New daily entry'}</h2>
          <p style={{ color: 'var(--text-muted)' }}>{editId ? 'Update your activity for this day.' : 'Record your ministry activity for the day.'}</p>
        </header>

        {error && (
          <div className="notice error animate-fade" style={{ marginBottom: '20px' }}>
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} /> <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmitDaily} className="glass card animate-fade" style={{ padding: '32px' }}>
          <div className="form-group" style={{ marginBottom: '28px' }}>
            <label htmlFor="log-date">Date of service</label>
            <div style={{ position: 'relative' }}>
              <Calendar size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                id="log-date"
                type="date"
                value={formData.date}
                max={today}
                onChange={e => setDate(e.target.value)}
                style={{ paddingLeft: '48px' }}
                required
                disabled={!!editId}
              />
            </div>
            {editId && <p className="field-hint">The date can&apos;t be changed while editing.</p>}

            {existingForDate ? (
              <div className="notice warn" style={{ marginTop: 12 }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  You already logged {formatDate(formData.date, false)}.{' '}
                  <Link href={`/new-report?edit=${existingForDate.id}`} style={{ fontWeight: 700, textDecoration: 'underline' }}>Edit that entry</Link>
                </span>
              </div>
            ) : isPastMonth && monthHasLogs && !editId ? (
              <div className="notice info" style={{ marginTop: 12 }}>
                <Send size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  Adding a day you missed in {monthLabel(selectedMonth)}? Go ahead. When it&apos;s complete,{' '}
                  <Link href={`/new-report/preview?month=${selectedMonth}`} style={{ fontWeight: 700, textDecoration: 'underline' }}>send that month&apos;s report</Link>.
                </span>
              </div>
            ) : (
              <p className="field-hint">This is a daily log. When the month ends, send your report from the Field Service Report page.</p>
            )}
          </div>

          {/* Attendance */}
          <div style={{ marginBottom: '28px', backgroundColor: 'var(--secondary)', padding: '18px 20px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ padding: '10px', borderRadius: '10px', backgroundColor: 'white', color: 'var(--primary)' }}>
                <CheckCircle2 size={22} />
              </div>
              <div>
                <h4 style={{ fontWeight: 600 }}>Shared in the ministry</h4>
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>Did you share in the ministry this day?</p>
              </div>
            </div>
            <label className="switch" style={{ margin: 0 }}>
              <input type="checkbox" checked={formData.attendance} onChange={e => setFormData(prev => ({ ...prev, attendance: e.target.checked }))} aria-label="Shared in the ministry" />
              <span className="slider round"></span>
            </label>
          </div>

          <fieldset style={{ border: 'none', padding: 0, margin: 0, opacity: formData.attendance ? 1 : 0.5 }} disabled={!formData.attendance}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '20px', marginBottom: '28px' }}>
              {isPioneer && (
                <div className="form-group" style={{ margin: 0 }}>
                  <label htmlFor="hours"><Clock size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Hours</label>
                  <input id="hours" type="number" name="hours" value={formData.hours} onChange={handleNumber} min="0" max="24" step="0.25" placeholder="0" />
                </div>
              )}
              <div className="form-group" style={{ margin: 0 }}>
                <label htmlFor="rvs"><Users size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Return visits</label>
                <input id="rvs" type="number" name="returnVisits" value={formData.returnVisits} onChange={handleNumber} min="0" placeholder="0" />
              </div>
              {isPioneer && (
                <div className="form-group" style={{ margin: 0 }}>
                  <label htmlFor="pubs"><FileText size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Publications</label>
                  <input id="pubs" type="number" name="publications" value={formData.publications} onChange={handleNumber} min="0" placeholder="0" />
                </div>
              )}
            </div>

            {/* Bible studies */}
            <section style={{ marginBottom: '28px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: 12 }}>
                <h3 style={{ fontSize: '1.125rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <BookOpen size={18} color="var(--primary)" /> Bible studies ({selectedIds.length})
                </h3>
                <button type="button" onClick={() => setIsAddingStudent(true)} style={{ fontSize: '0.8125rem', color: 'var(--primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', background: 'none' }}>
                  <PlusCircle size={14} /> New student
                </button>
              </div>
              <p className="field-hint" style={{ marginTop: 0, marginBottom: 12 }}>Tap each student you studied with, then say what you studied and where you started and stopped.</p>

              {bibleStudents.length > 0 ? (
                <div className="chip-row">
                  {bibleStudents.map(student => {
                    const selected = student.id in studies;
                    return (
                      <button
                        key={student.id}
                        type="button"
                        className={`chip${selected ? ' selected' : ''}`}
                        onClick={() => (selected ? removeStudy(student.id) : setStudyFor(student))}
                        aria-pressed={selected}
                      >
                        {student.name}
                        {selected ? <Check size={14} /> : <PlusCircle size={14} />}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div style={{ padding: '18px', border: '1px dashed var(--border)', borderRadius: '12px', textAlign: 'center' }}>
                  <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>No students yet. Use “New student” to add one.</p>
                </div>
              )}

              {selectedIds.length > 0 && (
                <ul style={{ listStyle: 'none', marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {selectedIds.map(id => {
                    const student = bibleStudents.find(s => s.id === id);
                    const draft = studies[id];
                    return (
                      <li key={id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 12, background: 'var(--background)' }}>
                        <BookOpen size={16} color="var(--primary)" style={{ flexShrink: 0 }} />
                        <span style={{ flex: 1, minWidth: 0, fontSize: '0.875rem' }}>
                          <strong>{student?.name ?? 'Removed student'}</strong>
                          <span style={{ color: 'var(--text-muted)' }}>
                            {draft ? ` · ${draft.materialTitle}, ${formatRange(draft)}` : ' · no study details recorded'}
                          </span>
                        </span>
                        {student && (
                          <button type="button" className="icon-btn" onClick={() => setStudyFor(student)} aria-label={`Edit study with ${student.name}`}>
                            <Pencil size={15} />
                          </button>
                        )}
                        <button type="button" className="icon-btn danger" onClick={() => removeStudy(id)} aria-label={`Remove ${student?.name ?? 'student'}`}>
                          <X size={15} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </fieldset>
          {!formData.attendance && (
            <p className="field-hint" style={{ marginTop: -12, marginBottom: 20 }}>Turn on “Shared in the ministry” to add hours, visits and studies.</p>
          )}

          <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <Link href="/field-service-report" className="btn btn-outline">Cancel</Link>
            <button type="submit" disabled={isSubmitting || !!existingForDate} className="btn btn-primary" style={{ padding: '12px 32px' }}>
              {isSubmitting ? 'Saving…' : editId ? 'Save changes' : 'Save daily log'}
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
              setStudies(prev => ({ ...prev, [studyFor.id]: { ...draft, date: formData.date } }));
              setStudyFor(null);
            }}
          />
        )}

        {isAddingStudent && (
          <div className="modal-backdrop animate-fade" role="dialog" aria-modal="true">
            <form
              className="glass card modal"
              style={{ maxWidth: 400 }}
              onSubmit={e => {
                e.preventDefault();
                handleQuickAdd();
              }}
            >
              <h3 style={{ marginBottom: '18px' }}>New student</h3>
              <div className="form-group" style={{ marginBottom: '22px' }}>
                <label htmlFor="quick-name">Full name</label>
                <input id="quick-name" type="text" value={newStudentName} onChange={e => setNewStudentName(e.target.value)} placeholder="Enter name" autoFocus />
              </div>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button type="button" onClick={() => setIsAddingStudent(false)} className="btn btn-outline" style={{ flex: 1 }}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={!newStudentName.trim()}>Add</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </LayoutWrapper>
  );
}

export default function NewReport() {
  return (
    <Suspense fallback={<LayoutWrapper><div className="empty-state">Loading…</div></LayoutWrapper>}>
      <NewReportContent />
    </Suspense>
  );
}
