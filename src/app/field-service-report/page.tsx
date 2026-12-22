'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle, BookOpen, Calendar, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock, Edit2, FileDown, FileText,
  Lock, PlusCircle, Send, Trash2, Unlock, Users,
} from 'lucide-react';
import LayoutWrapper from '@/components/LayoutWrapper';
import MonthPicker from '@/components/MonthPicker';
import { useApp } from '@/context/AppContext';
import { isPioneerRole, logsForMonth, summarizeMonth } from '@/lib/reportTotals';
import { downloadReportPdf } from '@/lib/reportShare';
import { addMonths, currentMonthStr, formatDate, monthLabel } from '@/lib/dates';
import { formatRange } from '@/lib/study';

const VIA: Record<string, string> = { email: 'by email', whatsapp: 'on WhatsApp', copy: 'by message', pdf: 'as a PDF', auto: 'automatically' };

function sentOn(sentAt: unknown) {
  const d = sentAt && typeof (sentAt as { toDate?: () => Date }).toDate === 'function' ? (sentAt as { toDate: () => Date }).toDate() : null;
  return d ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
}

function FieldServiceReportContent() {
  const { reports, sentReports, bibleStudents, deleteReport, reopenMonth, user, isMonthLocked, reportsLoaded } = useApp();
  const initialMonth = useSearchParams().get('month');
  const thisMonth = currentMonthStr();
  const [selectedMonth, setSelectedMonth] = useState(initialMonth && /^\d{4}-\d{2}$/.test(initialMonth) ? initialMonth : thisMonth);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [confirmReopen, setConfirmReopen] = useState(false);
  const [error, setError] = useState('');

  const pioneer = isPioneerRole(user?.role);
  const isPastMonth = selectedMonth < thisMonth;
  const summary = useMemo(() => summarizeMonth(selectedMonth, reports, sentReports), [selectedMonth, reports, sentReports]);
  const logs = useMemo(
    () => logsForMonth(reports, selectedMonth).sort((a, b) => b.date.localeCompare(a.date)),
    [reports, selectedMonth],
  );
  const { totals, sent } = summary;
  const isSent = !!sent;

  /** What was studied with each student on a given log. */
  const studyLine = (reportId: string, studentId: string) => {
    const student = bibleStudents.find(s => s.id === studentId);
    const session = student?.sessions?.find(s => s.reportId === reportId);
    return { name: student?.name ?? 'Removed student', detail: session ? `${session.materialTitle}, ${formatRange(session)}` : '' };
  };

  const stats = [
    { icon: <CalendarDays size={14} />, label: 'Days in ministry', value: totals.attendanceCount },
    { icon: <BookOpen size={14} />, label: 'Bible studies', value: totals.bibleStudies },
    { icon: <Users size={14} />, label: 'Return visits', value: totals.returnVisits },
    ...(pioneer
      ? [
          { icon: <Clock size={14} />, label: 'Hours', value: totals.hours },
          { icon: <FileText size={14} />, label: 'Publications', value: totals.publications },
        ]
      : []),
  ];

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
      <header style={{ marginBottom: '32px', display: 'flex', flexWrap: 'wrap', gap: '16px', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '1.75rem' }}>Field Service Report</h2>
          <p style={{ color: 'var(--text-muted)' }}>Your daily logs, and the monthly report you send your overseer.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--border)', borderRadius: 12, background: 'white' }}>
            <button className="icon-btn" onClick={() => setSelectedMonth(addMonths(selectedMonth, -1))} aria-label="Previous month">
              <ChevronLeft size={18} />
            </button>
            <button
              onClick={() => setIsPickerOpen(true)}
              style={{ padding: '8px 6px', fontWeight: 600, background: 'none', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: 8, minWidth: 150, justifyContent: 'center' }}
            >
              <Calendar size={16} /> {monthLabel(selectedMonth)}
            </button>
            <button className="icon-btn" onClick={() => setSelectedMonth(addMonths(selectedMonth, 1))} disabled={selectedMonth >= thisMonth} aria-label="Next month" style={{ opacity: selectedMonth >= thisMonth ? 0.3 : 1 }}>
              <ChevronRight size={18} />
            </button>
          </div>
          <Link href="/new-report" className="btn btn-primary">
            <PlusCircle size={18} /> Log activity
          </Link>
        </div>
      </header>

      {isPickerOpen && <MonthPicker currentMonth={selectedMonth} onChange={setSelectedMonth} onClose={() => setIsPickerOpen(false)} />}

      {error && (
        <div className="notice error" style={{ marginBottom: 20 }}>
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} /> <span>{error}</span>
        </div>
      )}

      {/* Month summary */}
      <section className="glass card" style={{ padding: '24px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: '20px', flexWrap: 'wrap' }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '4px' }}>{monthLabel(selectedMonth)}</h3>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
              {summary.source === 'sent' && logs.length === 0
                ? 'Sent as monthly totals (no daily logs)'
                : `${logs.length} daily log${logs.length === 1 ? '' : 's'}`}
            </p>
          </div>
          <span
            style={{
              padding: '6px 12px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 600,
              backgroundColor: isSent ? '#dcfce7' : isPastMonth ? '#fff7ed' : '#e0f2fe',
              color: isSent ? '#166534' : isPastMonth ? '#c2410c' : '#0369a1',
              display: 'flex', alignItems: 'center', gap: '6px',
            }}
          >
            {isSent ? <CheckCircle2 size={14} /> : isPastMonth ? <AlertCircle size={14} /> : <Clock size={14} />}
            {isSent ? 'Sent' : isPastMonth ? 'Not sent yet' : 'In progress'}
          </span>
        </div>

        <div className="stat-grid" style={{ marginBottom: 20 }}>
          {stats.map(stat => (
            <div key={stat.label} className="stat">
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{stat.icon} {stat.label}</span>
              <strong>{stat.value}</strong>
            </div>
          ))}
        </div>

        {isSent ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <p style={{ flex: 1, minWidth: 220, color: '#15803d', fontSize: '0.875rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Lock size={16} /> Sent{sent?.sentVia && VIA[sent.sentVia] ? ` ${VIA[sent.sentVia]}` : ''}{sentOn(sent?.sentAt) ? ` on ${sentOn(sent?.sentAt)}` : ''}. This month is locked.
            </p>
            <Link href={`/new-report/preview?month=${selectedMonth}`} className="btn btn-ghost btn-sm">
              <Send size={15} /> Share again
            </Link>
            <button className="btn btn-ghost btn-sm" onClick={() => setConfirmReopen(true)}>
              <Unlock size={15} /> Reopen
            </button>
          </div>
        ) : summary.source === 'none' ? (
          isPastMonth ? (
            <div className="notice warn">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                Nothing logged for {monthLabel(selectedMonth)}. To send this month&apos;s report,{' '}
                <Link href="/new-report" style={{ fontWeight: 700, textDecoration: 'underline' }}>log activity</Link> and pick a date in {monthLabel(selectedMonth)}: you&apos;ll be able to enter the month&apos;s totals.
              </span>
            </div>
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Log each day you share in the ministry. At the end of the month, send the report from here.</p>
          )
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <p style={{ flex: 1, minWidth: 220, color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              {isPastMonth
                ? 'This month is over. Send the report to your overseer by email or WhatsApp.'
                : 'Keep logging through the month. You can send the report once the month ends.'}
            </p>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() =>
                downloadReportPdf({ name: user?.name || '', role: user?.role, month: selectedMonth, totals, logs }).catch(err => setError((err as Error).message))
              }
            >
              <FileDown size={15} /> PDF
            </button>
            <Link href={`/new-report/preview?month=${selectedMonth}`} className={`btn btn-sm ${isPastMonth ? 'btn-primary' : 'btn-ghost'}`}>
              <Send size={15} /> Send report
            </Link>
          </div>
        )}
      </section>

      {/* Daily logs */}
      <section className="glass card" style={{ padding: 0, overflow: 'hidden' }}>
        {!reportsLoaded ? (
          <p className="empty-state">Loading…</p>
        ) : logs.length === 0 ? (
          <div className="empty-state" style={{ padding: '56px 24px' }}>
            <FileText size={44} color="var(--border)" style={{ marginBottom: 12 }} />
            <p>No daily logs for this month.</p>
          </div>
        ) : (
          <ul style={{ listStyle: 'none' }}>
            {logs.map((report, i) => {
              const locked = isMonthLocked(report.date);
              const studentIds = Object.keys(report.studentStudyCounts || {});
              return (
                <li key={report.id} style={{ display: 'flex', gap: 16, padding: '18px 24px', borderTop: i ? '1px solid var(--border)' : 'none', alignItems: 'flex-start' }}>
                  <div style={{ width: 52, flexShrink: 0, textAlign: 'center' }}>
                    <div style={{ fontSize: '1.375rem', fontWeight: 700, lineHeight: 1 }}>{Number(report.date.slice(8, 10))}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{formatDate(report.date, false).split(',')[0]}</div>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {report.attendance ? (
                      <div className="chip-row" style={{ gap: 6 }}>
                        {pioneer && <span className="chip soft" style={{ padding: '3px 10px', fontSize: '0.75rem' }}>{report.hours || 0} h</span>}
                        <span className="chip soft" style={{ padding: '3px 10px', fontSize: '0.75rem' }}>{report.returnVisits || 0} RV</span>
                        <span className="chip soft" style={{ padding: '3px 10px', fontSize: '0.75rem' }}>{studentIds.length || report.bibleStudies || 0} BS</span>
                        {pioneer && <span className="chip soft" style={{ padding: '3px 10px', fontSize: '0.75rem' }}>{report.publications || 0} pubs</span>}
                      </div>
                    ) : (
                      <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Didn&apos;t share in the ministry</span>
                    )}
                    {studentIds.length > 0 && (
                      <ul style={{ listStyle: 'none', marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {studentIds.map(id => {
                          const line = studyLine(report.id, id);
                          return (
                            <li key={id} style={{ fontSize: '0.8125rem', display: 'flex', gap: 6, alignItems: 'baseline' }}>
                              <BookOpen size={12} color="var(--primary)" style={{ flexShrink: 0, position: 'relative', top: 1 }} />
                              <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                                <Link href={`/students/view?id=${encodeURIComponent(id)}`} style={{ fontWeight: 600 }}>{line.name}</Link>
                                {line.detail && <span style={{ color: 'var(--text-muted)' }}> · {line.detail}</span>}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                  {locked ? (
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Lock size={12} /> Locked
                    </span>
                  ) : (
                    <div style={{ display: 'flex' }}>
                      <Link href={`/new-report?edit=${report.id}`} className="icon-btn" aria-label={`Edit ${formatDate(report.date)}`}>
                        <Edit2 size={17} />
                      </Link>
                      <button onClick={() => setDeleteConfirmId(report.id)} className="icon-btn danger" aria-label={`Delete ${formatDate(report.date)}`}>
                        <Trash2 size={17} />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {deleteConfirmId && (
        <div className="modal-backdrop animate-fade" role="alertdialog" aria-modal="true">
          <div className="glass card modal" style={{ maxWidth: 400, textAlign: 'center' }}>
            <div style={{ width: 60, height: 60, borderRadius: '50%', backgroundColor: '#fee2e2', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
              <Trash2 size={28} />
            </div>
            <h3 style={{ marginBottom: 10 }}>Delete this day?</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: 26 }}>The log is removed. Studies you recorded stay in each student&apos;s history.</p>
            <div style={{ display: 'flex', gap: 12 }}>
              <button onClick={() => setDeleteConfirmId(null)} className="btn btn-outline" style={{ flex: 1 }}>Cancel</button>
              <button
                onClick={() => {
                  deleteReport(deleteConfirmId).catch(err => setError((err as Error).message));
                  setDeleteConfirmId(null);
                }}
                className="btn btn-primary"
                style={{ flex: 1, backgroundColor: '#ef4444' }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmReopen && (
        <div className="modal-backdrop animate-fade" role="alertdialog" aria-modal="true">
          <div className="glass card modal" style={{ maxWidth: 420, textAlign: 'center' }}>
            <div style={{ width: 60, height: 60, borderRadius: '50%', backgroundColor: '#fef3c7', color: '#b45309', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
              <Unlock size={28} />
            </div>
            <h3 style={{ marginBottom: 10 }}>Reopen {monthLabel(selectedMonth)}?</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: 26, lineHeight: 1.5 }}>
              You&apos;ll be able to change this month&apos;s logs again. Your overseer already has the old report, so send them the corrected one afterwards.
            </p>
            <div style={{ display: 'flex', gap: 12 }}>
              <button onClick={() => setConfirmReopen(false)} className="btn btn-outline" style={{ flex: 1 }}>Cancel</button>
              <button
                onClick={() => {
                  reopenMonth(selectedMonth).catch(err => setError((err as Error).message));
                  setConfirmReopen(false);
                }}
                className="btn btn-primary"
                style={{ flex: 1 }}
              >
                Reopen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function FieldServiceReport() {
  return (
    <LayoutWrapper>
      <Suspense fallback={<div className="empty-state">Loading…</div>}>
        <FieldServiceReportContent />
      </Suspense>
    </LayoutWrapper>
  );
}
