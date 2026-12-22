'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  BookOpen, CalendarDays, CheckCircle2, ChevronRight, Clock, FileText, Pencil, Plus, Send, Sparkles, UserCog, Users,
} from 'lucide-react';
import AppShell from '@/components/shell/AppShell';
import PageHeader from '@/components/ui/PageHeader';
import Notice from '@/components/ui/Notice';
import EmptyState, { SkeletonList } from '@/components/ui/EmptyState';
import { useApp } from '@/context/AppContext';
import { isPioneerRole, summarizeMonth } from '@/lib/reportTotals';
import { addMonths, currentMonthStr, formatDate, monthLabel, todayStr } from '@/lib/dates';
import { formatRange, latestSession } from '@/lib/study';
import { logMetrics } from '@/lib/logMetrics';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function Dashboard() {
  const { user, reports, sentReports, bibleStudents, reportsLoaded } = useApp();

  const currentMonth = currentMonthStr();
  const lastMonth = addMonths(currentMonth, -1);
  const today = todayStr();
  const now = new Date();
  const weekday = now.toLocaleDateString('en-US', { weekday: 'long' });
  const pioneer = isPioneerRole(user?.role);

  const { totals, sent } = useMemo(() => summarizeMonth(currentMonth, reports, sentReports), [currentMonth, reports, sentReports]);
  const last = useMemo(() => summarizeMonth(lastMonth, reports, sentReports), [lastMonth, reports, sentReports]);
  const lastMonthUnsent = !last.sent && last.source === 'logs';

  const monthLogs = useMemo(
    () => reports.filter(r => r.date.startsWith(currentMonth)).sort((a, b) => b.date.localeCompare(a.date)),
    [reports, currentMonth],
  );
  const todayLog = reports.find(r => r.date === today);
  const studiesToday = bibleStudents.filter(s => s.meetingDays?.includes(weekday));
  const latestStudies = useMemo(
    () =>
      bibleStudents
        .map(s => ({ s, latest: latestSession(s) }))
        .filter((x): x is { s: typeof x.s; latest: NonNullable<typeof x.latest> } => !!x.latest)
        .sort((a, b) => b.latest.date.localeCompare(a.latest.date))
        .slice(0, 4),
    [bibleStudents],
  );
  const hasOverseerContact = !!(user?.overseerEmail || user?.overseerPhone);
  const wrapSeason = now.getMonth() === 11 || now.getMonth() === 0;
  const wrapYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
  const firstName = user?.name?.trim().split(/\s+/)[0];

  const heroStats = [
    pioneer
      ? { label: 'Hours', value: totals.hours, icon: Clock }
      : { label: 'Days in ministry', value: totals.attendanceCount, icon: CalendarDays },
    { label: 'Return visits', value: totals.returnVisits, icon: Users },
    { label: 'Bible studies', value: totals.bibleStudies, icon: BookOpen },
    pioneer
      ? { label: 'Publications', value: totals.publications, icon: FileText }
      : { label: 'Days logged', value: monthLogs.length, icon: CheckCircle2 },
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow={now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
        title={`${greeting()}${firstName ? `, ${firstName}` : ''}`}
        subtitle="Here's your field service at a glance."
      />

      <div className="stack">
        {lastMonthUnsent && (
          <Notice
            tone="brand"
            inline
            icon={<Send size={18} />}
            title={`${monthLabel(lastMonth)} is ready to send`}
            actions={
              <Link href={`/new-report/preview?month=${lastMonth}`} className="btn btn-primary btn-sm">
                Review &amp; send
              </Link>
            }
          >
            You logged {last.logCount} day{last.logCount === 1 ? '' : 's'}. Send the report to your overseer.
          </Notice>
        )}

        {!hasOverseerContact && (
          <Notice
            tone="warn"
            inline
            icon={<UserCog size={18} />}
            title="Add your group overseer"
            actions={
              <Link href="/settings#overseer" className="btn btn-secondary btn-sm">
                Add details
              </Link>
            }
          >
            Save their email or WhatsApp number so sending your report takes one tap.
          </Notice>
        )}

        {/* This month */}
        <section className="hero" aria-labelledby="month-heading">
          <div className="row row-between row-wrap" style={{ alignItems: 'flex-start' }}>
            <div>
              <p className="hero-muted text-sm strong">This month</p>
              <h2 id="month-heading" style={{ fontSize: 'clamp(1.375rem, 1.1rem + 1vw, 1.75rem)', marginTop: 2 }}>
                {monthLabel(currentMonth)}
              </h2>
            </div>
            <span className="badge" style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', borderColor: 'rgba(255,255,255,0.24)' }}>
              {sent ? <CheckCircle2 size={14} /> : <Clock size={14} />}
              {sent ? 'Report sent' : 'In progress'}
            </span>
          </div>

          <div className="hero-stats">
            {heroStats.map(s => (
              <div key={s.label} className="hero-stat">
                <div className="hero-stat-value">{s.value}</div>
                <div className="hero-stat-label">{s.label}</div>
              </div>
            ))}
          </div>

          <div className="row row-wrap mt-3" style={{ gap: 10 }}>
            {sent ? (
              <Link href="/field-service-report" className="btn btn-on-hero">
                View report <ChevronRight size={18} />
              </Link>
            ) : todayLog ? (
              <>
                <span className="row hero-muted text-sm" style={{ gap: 6, marginRight: 'auto' }}>
                  <CheckCircle2 size={16} /> Today is logged
                </span>
                <Link href={`/new-report?edit=${todayLog.id}`} className="btn btn-on-hero-ghost">
                  <Pencil size={16} /> Edit today
                </Link>
                <Link href="/field-service-report" className="btn btn-on-hero">
                  View report
                </Link>
              </>
            ) : (
              <>
                <span className="hero-muted text-sm" style={{ marginRight: 'auto' }}>You haven&apos;t logged today yet.</span>
                <Link href="/new-report" className="btn btn-on-hero">
                  <Plus size={18} /> Log today
                </Link>
              </>
            )}
          </div>
        </section>

        {wrapSeason && (
          <Link href="/wrap" className="card card-link card-pad wrap-card">
            <span className="wrap-card-icon">
              <Sparkles size={22} />
            </span>
            <span className="grow">
              <strong style={{ display: 'block' }}>Your {wrapYear} Wrapped is here</strong>
              <span className="text-sm muted">A look back at your year in the ministry, with music.</span>
            </span>
            <ChevronRight size={20} className="muted" />
          </Link>
        )}

        <div className="split">
          <section aria-labelledby="recent-heading">
            <h2 id="recent-heading" className="section-title">
              Days this month
              <Link href="/field-service-report" className="section-link">
                All reports <ChevronRight size={15} />
              </Link>
            </h2>
            <div className="card card-flush">
              {!reportsLoaded ? (
                <SkeletonList rows={3} height={52} />
              ) : monthLogs.length === 0 ? (
                <EmptyState
                  icon={<CalendarDays size={26} />}
                  title="Nothing logged yet"
                  action={
                    <Link href="/new-report" className="btn btn-primary">
                      <Plus size={18} /> Log your first day
                    </Link>
                  }
                >
                  Each day you share in the ministry, add it here. It takes a few seconds.
                </EmptyState>
              ) : (
                <ul className="list">
                  {monthLogs.slice(0, 6).map(log => (
                    <li key={log.id}>
                      <Link href={`/new-report?edit=${log.id}`} className="list-item">
                        <span className={`date-badge${log.attendance ? '' : ' date-badge-muted'}`}>
                          <strong>{Number(log.date.slice(8, 10))}</strong>
                          <span>{formatDate(log.date, false).split(',')[0]}</span>
                        </span>
                        <span className="list-item-body">
                          <span className="list-item-title">{log.date === today ? 'Today' : formatDate(log.date, false)}</span>
                          <span className="list-item-meta" style={{ display: 'block' }}>{logMetrics(log, pioneer)}</span>
                        </span>
                        <ChevronRight size={18} className="muted" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <aside className="stack" aria-label="Bible studies">
            {studiesToday.length > 0 && (
              <section>
                <h2 className="section-title">Studies on {weekday}s</h2>
                <div className="card card-flush">
                  <ul className="list">
                    {studiesToday.map(student => {
                      const latest = latestSession(student);
                      return (
                        <li key={student.id}>
                          <Link href={`/students/view?id=${encodeURIComponent(student.id)}`} className="list-item">
                            <span className="avatar avatar-soft" aria-hidden="true">
                              <BookOpen size={17} />
                            </span>
                            <span className="list-item-body">
                              <span className="list-item-title">{student.name}</span>
                              <span className="list-item-meta truncate" style={{ display: 'block' }}>
                                {latest
                                  ? `Start from ${latest.unit !== 'Other' ? `${latest.unit} ` : ''}${latest.stop} · ${latest.materialTitle}`
                                  : 'No studies recorded yet'}
                              </span>
                            </span>
                            <ChevronRight size={18} className="muted" />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </section>
            )}

            <section>
              <h2 className="section-title">
                Latest studies
                <Link href="/students" className="section-link">
                  Students <ChevronRight size={15} />
                </Link>
              </h2>
              <div className="card card-flush">
                {latestStudies.length === 0 ? (
                  <EmptyState
                    icon={<BookOpen size={26} />}
                    title="No studies yet"
                    action={
                      <Link href="/students" className="btn btn-secondary btn-sm">
                        Add a Bible student
                      </Link>
                    }
                  >
                    Record what you study and where you stop, so you always know where to pick up.
                  </EmptyState>
                ) : (
                  <ul className="list">
                    {latestStudies.map(({ s, latest }) => (
                      <li key={s.id}>
                        <Link href={`/students/view?id=${encodeURIComponent(s.id)}`} className="list-item">
                          <span className="list-item-body">
                            <span className="list-item-title">{s.name}</span>
                            <span className="list-item-meta truncate" style={{ display: 'block' }}>
                              {latest.materialTitle}, {formatRange(latest)}
                            </span>
                          </span>
                          <span className="text-xs muted" style={{ flexShrink: 0 }}>{formatDate(latest.date, false).replace(/^\w+, /, '')}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AppShell>
      <Dashboard />
    </AppShell>
  );
}
