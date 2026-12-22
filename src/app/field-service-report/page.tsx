'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle, BookOpen, CalendarDays, CheckCircle2, Clock, FileDown, FileText, Lock, Pencil, Plus, Send, Trash2, Unlock, Users,
} from 'lucide-react';
import AppShell, { ScreenLoader } from '@/components/shell/AppShell';
import PageHeader from '@/components/ui/PageHeader';
import MonthSwitcher from '@/components/ui/MonthSwitcher';
import Notice from '@/components/ui/Notice';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import EmptyState, { SkeletonList } from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { useApp } from '@/context/AppContext';
import { isPioneerRole, logsForMonth, summarizeMonth } from '@/lib/reportTotals';
import { downloadReportPdf } from '@/lib/reportShare';
import { currentMonthStr, formatDate, monthLabel } from '@/lib/dates';
import { formatRange } from '@/lib/study';
import { logMetrics } from '@/lib/logMetrics';

const VIA: Record<string, string> = { email: 'by email', whatsapp: 'on WhatsApp', copy: 'by message', pdf: 'as a PDF', auto: 'automatically' };

function sentOn(sentAt: unknown) {
  const d = sentAt && typeof (sentAt as { toDate?: () => Date }).toDate === 'function' ? (sentAt as { toDate: () => Date }).toDate() : null;
  return d ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
}

const isMonth = (m: string | null): m is string => !!m && /^\d{4}-\d{2}$/.test(m);

function ReportsContent() {
  const { reports, sentReports, bibleStudents, deleteReport, reopenMonth, user, isMonthLocked, reportsLoaded } = useApp();
  const router = useRouter();
  const toast = useToast();
  const params = useSearchParams();
  const thisMonth = currentMonthStr();
  const [selectedMonth, setSelectedMonth] = useState(() => (isMonth(params.get('month')) ? params.get('month')! : thisMonth));
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [confirmReopen, setConfirmReopen] = useState(false);
  const [error, setError] = useState('');

  const pioneer = isPioneerRole(user?.role);
  const isPastMonth = selectedMonth < thisMonth;
  const summary = useMemo(() => summarizeMonth(selectedMonth, reports, sentReports), [selectedMonth, reports, sentReports]);
  const logs = useMemo(() => logsForMonth(reports, selectedMonth).sort((a, b) => b.date.localeCompare(a.date)), [reports, selectedMonth]);
  const { totals, sent } = summary;

  const changeMonth = (m: string) => {
    setSelectedMonth(m);
    setError('');
    // Keep the month in the address, so Back and refresh return here.
    router.replace(m === thisMonth ? '/field-service-report' : `/field-service-report?month=${m}`, { scroll: false });
  };

  const studentName = (id: string) => bibleStudents.find(s => s.id === id)?.name;
  const studyDetail = (reportId: string, studentId: string) => {
    const session = bibleStudents.find(s => s.id === studentId)?.sessions?.find(s => s.reportId === reportId);
    return session ? `${session.materialTitle}, ${formatRange(session)}` : '';
  };

  const stats = [
    { icon: CalendarDays, label: 'Days in ministry', value: totals.attendanceCount },
    ...(pioneer ? [{ icon: Clock, label: 'Hours', value: totals.hours }] : []),
    { icon: Users, label: 'Return visits', value: totals.returnVisits },
    { icon: BookOpen, label: 'Bible studies', value: totals.bibleStudies },
    ...(pioneer ? [{ icon: FileText, label: 'Publications', value: totals.publications }] : []),
  ];

  const status = sent
    ? { tone: 'badge-success', icon: CheckCircle2, text: 'Sent' }
    : isPastMonth
      ? { tone: 'badge-warning', icon: AlertCircle, text: summary.source === 'none' ? 'Nothing logged' : 'Not sent yet' }
      : { tone: 'badge-info', icon: Clock, text: 'In progress' };

  const downloadPdf = () =>
    downloadReportPdf({ name: user?.name || '', role: user?.role, month: selectedMonth, totals, logs, status: sent ? 'Sent' : undefined }).catch(err =>
      setError(`Couldn't create the PDF: ${(err as Error).message}`),
    );

  const toDelete = logs.find(l => l.id === deleteId);

  return (
    <div className="page page-narrow" style={{ maxWidth: 880 }}>
      <PageHeader
        title="Field service report"
        subtitle="Your daily logs, and the monthly report you send your overseer."
        actions={
          <>
            <MonthSwitcher month={selectedMonth} onChange={changeMonth} />
            <Link href="/new-report" className="btn btn-primary hide-mobile">
              <Plus size={18} /> Log activity
            </Link>
          </>
        }
      />

      {error && <Notice tone="error" className="mb-2">{error}</Notice>}

      <div className="stack">
        {/* Month summary */}
        <section className="card card-pad-lg" aria-labelledby="summary-heading">
          <div className="card-header" style={{ alignItems: 'flex-start' }}>
            <div>
              <h2 id="summary-heading" className="card-title" style={{ fontSize: '1.25rem' }}>{monthLabel(selectedMonth)}</h2>
              <p className="card-subtitle">
                {summary.source === 'sent' && logs.length === 0
                  ? 'Sent as monthly totals'
                  : `${logs.length} daily log${logs.length === 1 ? '' : 's'}`}
              </p>
            </div>
            <span className={`badge ${status.tone}`}>
              <status.icon size={14} /> {status.text}
            </span>
          </div>

          <div className="stat-grid">
            {stats.map(s => (
              <div key={s.label} className="stat">
                <span className="stat-label">
                  <s.icon size={14} /> {s.label}
                </span>
                <div className="stat-value">{s.value}</div>
              </div>
            ))}
          </div>

          <div className="mt-3">
            {sent ? (
              <div className="row row-wrap" style={{ gap: 10 }}>
                <p className="row text-sm grow" style={{ gap: 8, color: 'var(--success-text)', fontWeight: 600, flexBasis: 240 }}>
                  <Lock size={16} style={{ flexShrink: 0 }} />
                  <span>
                    Sent{sent.sentVia && VIA[sent.sentVia] ? ` ${VIA[sent.sentVia]}` : ''}
                    {sentOn(sent.sentAt) ? ` on ${sentOn(sent.sentAt)}` : ''}. This month is locked.
                  </span>
                </p>
                <Link href={`/new-report/preview?month=${selectedMonth}`} className="btn btn-secondary btn-sm">
                  <Send size={15} /> Share again
                </Link>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmReopen(true)}>
                  <Unlock size={15} /> Reopen
                </button>
              </div>
            ) : summary.source === 'none' ? (
              isPastMonth ? (
                <Notice
                  tone="warn"
                  title={`Nothing logged for ${monthLabel(selectedMonth)}`}
                  actions={
                    <Link href={`/new-report?month=${selectedMonth}`} className="btn btn-secondary btn-sm">
                      Enter this month&apos;s totals
                    </Link>
                  }
                >
                  You can still send this month&apos;s report by entering its totals.
                </Notice>
              ) : (
                <p className="text-sm muted">Log each day you share in the ministry. When the month ends, send your report from here.</p>
              )
            ) : (
              <div className="row row-wrap" style={{ gap: 10 }}>
                <p className="text-sm muted grow" style={{ flexBasis: 240 }}>
                  {isPastMonth
                    ? 'This month is over. Review the numbers and send them to your overseer.'
                    : 'Keep logging through the month. You can send the report once it ends.'}
                </p>
                <button type="button" className="btn btn-secondary btn-sm" onClick={downloadPdf}>
                  <FileDown size={15} /> PDF
                </button>
                <Link href={`/new-report/preview?month=${selectedMonth}`} className={`btn btn-sm ${isPastMonth ? 'btn-primary' : 'btn-secondary'}`}>
                  <Send size={15} /> {isPastMonth ? 'Review & send' : 'Preview report'}
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* Daily logs */}
        <section aria-labelledby="logs-heading">
          <h2 id="logs-heading" className="section-title">Daily logs</h2>
          <div className="card card-flush">
            {!reportsLoaded ? (
              <SkeletonList rows={4} height={56} />
            ) : logs.length === 0 ? (
              <EmptyState
                icon={<FileText size={26} />}
                title="No daily logs"
                action={
                  !sent && (
                    <Link href={selectedMonth === thisMonth ? '/new-report' : `/new-report?month=${selectedMonth}`} className="btn btn-primary">
                      <Plus size={18} /> Log activity
                    </Link>
                  )
                }
              >
                {sent ? 'This month was sent as totals.' : `Nothing logged in ${monthLabel(selectedMonth)} yet.`}
              </EmptyState>
            ) : (
              <ul className="list">
                {logs.map(log => {
                  const locked = isMonthLocked(log.date);
                  const studentIds = Object.keys(log.studentStudyCounts || {}).filter(id => studentName(id));
                  return (
                    <li key={log.id} className="list-item list-item-top">
                      <span className={`date-badge${log.attendance ? '' : ' date-badge-muted'}`}>
                        <strong>{Number(log.date.slice(8, 10))}</strong>
                        <span>{formatDate(log.date, false).split(',')[0]}</span>
                      </span>
                      <div className="list-item-body">
                        <p className="list-item-title">{formatDate(log.date, false)}</p>
                        <p className="list-item-meta">{logMetrics(log, pioneer)}</p>
                        {studentIds.length > 0 && (
                          <ul className="study-lines">
                            {studentIds.map(id => {
                              const detail = studyDetail(log.id, id);
                              return (
                                <li key={id} className="study-line">
                                  <BookOpen size={12} />
                                  <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                                    <Link href={`/students/view?id=${encodeURIComponent(id)}`}>{studentName(id)}</Link>
                                    {detail && ` · ${detail}`}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                      {locked ? (
                        <span className="tag tag-neutral" title="This month has been sent">
                          <Lock size={12} /> Locked
                        </span>
                      ) : (
                        <div className="list-item-actions">
                          <Link href={`/new-report?edit=${log.id}`} className="icon-btn" aria-label={`Edit ${formatDate(log.date)}`}>
                            <Pencil size={17} />
                          </Link>
                          <button type="button" onClick={() => setDeleteId(log.id)} className="icon-btn danger" aria-label={`Delete ${formatDate(log.date)}`}>
                            <Trash2 size={17} />
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>

      {toDelete && (
        <ConfirmDialog
          title={`Delete ${formatDate(toDelete.date, false)}?`}
          body="The log is removed from this month. Studies you recorded stay in each student's history."
          confirmLabel="Delete log"
          onCancel={() => setDeleteId(null)}
          onConfirm={async () => {
            await deleteReport(toDelete.id);
            setDeleteId(null);
            toast('Daily log deleted');
          }}
        />
      )}

      {confirmReopen && (
        <ConfirmDialog
          tone="warn"
          icon={<Unlock size={24} />}
          title={`Reopen ${monthLabel(selectedMonth)}?`}
          body="You'll be able to change this month's logs again. Your overseer already has the old report, so send them the corrected one afterwards."
          confirmLabel="Reopen month"
          onCancel={() => setConfirmReopen(false)}
          onConfirm={async () => {
            await reopenMonth(selectedMonth);
            setConfirmReopen(false);
            toast(`${monthLabel(selectedMonth)} reopened`);
          }}
        />
      )}
    </div>
  );
}

export default function FieldServiceReportPage() {
  return (
    <AppShell>
      <Suspense fallback={<ScreenLoader />}>
        <ReportsContent />
      </Suspense>
    </AppShell>
  );
}
