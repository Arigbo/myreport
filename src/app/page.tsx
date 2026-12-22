'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { AlarmClock, ArrowRight, Check, ChevronRight, Pencil, Plus, Send, UserCog } from 'lucide-react';
import AppShell, { initials } from '@/components/shell/AppShell';
import PageHeader from '@/components/ui/PageHeader';
import Notice from '@/components/ui/Notice';
import EmptyState, { SkeletonList } from '@/components/ui/EmptyState';
import HourTarget from '@/components/ui/HourTarget';
import DueStatus from '@/components/DueStatus';
import { useApp } from '@/context/AppContext';
import { isPioneerRole, monthlyHourTarget, summarizeMonth } from '@/lib/reportTotals';
import { addMonths, currentMonthStr, formatDate, monthLabel, todayStr } from '@/lib/dates';
import { formatRange, latestSession } from '@/lib/study';
import { logMetrics } from '@/lib/logMetrics';
import { activeReturnVisits, byUrgency, dueStatus } from '@/lib/returnVisits';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** "Ada", "Ada and Musa", "Ada, Musa and 2 others". */
function namesList(names: string[]) {
  const first = names.map(n => n.trim().split(/\s+/)[0]);
  if (first.length <= 2) return first.join(' and ');
  if (first.length === 3) return `${first[0]}, ${first[1]} and ${first[2]}`;
  return `${first[0]}, ${first[1]} and ${first.length - 2} others`;
}

function Dashboard() {
  const { user, reports, sentReports, bibleStudents, reportsLoaded, returnVisits } = useApp();

  const currentMonth = currentMonthStr();
  const lastMonth = addMonths(currentMonth, -1);
  const today = todayStr();
  const now = new Date();
  const weekday = now.toLocaleDateString('en-US', { weekday: 'long' });
  const pioneer = isPioneerRole(user?.role);
  const hourTarget = monthlyHourTarget(user?.role);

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
  const visits = useMemo(
    () => activeReturnVisits(returnVisits).sort(byUrgency).map(rv => ({ rv, status: dueStatus(rv) })),
    [returnVisits],
  );
  const overdueVisits = visits.filter(v => v.status.kind === 'overdue');
  const dueVisits = visits.filter(v => v.status.kind !== 'later');
  const nextVisit = visits.find(v => v.status.kind === 'later');
  const hasOverseerContact = !!(user?.overseerEmail || user?.overseerPhone);
  const wrapSeason = now.getMonth() === 11 || now.getMonth() === 0;
  const wrapYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
  const firstName = user?.name?.trim().split(/\s+/)[0];

  // The lead figure is set large; the rest sit in a row underneath.
  const lead = pioneer
    ? { value: totals.hours, unit: totals.hours === 1 ? 'hour' : 'hours' }
    : { value: totals.attendanceCount, unit: totals.attendanceCount === 1 ? 'day in the ministry' : 'days in the ministry' };
  const figures = [
    { label: 'Return visits', value: totals.returnVisits },
    { label: 'Bible studies', value: totals.bibleStudies },
    pioneer ? { label: 'Publications', value: totals.publications } : { label: 'Days logged', value: monthLogs.length },
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow={now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
        title={
          firstName ? (
            <>
              {greeting()}, <em>{firstName}.</em>
            </>
          ) : (
            `${greeting()}.`
          )
        }
      />

      <div className="stack">
        {overdueVisits.length > 0 && (
          <Notice
            tone="error"
            inline
            icon={<AlarmClock size={18} />}
            title={`${overdueVisits.length} return ${overdueVisits.length === 1 ? 'visit is' : 'visits are'} overdue`}
            actions={
              <Link
                href={overdueVisits.length === 1 ? `/return-visits/view?id=${encodeURIComponent(overdueVisits[0].rv.id)}` : '/return-visits'}
                className="btn btn-secondary btn-sm"
              >
                {overdueVisits.length === 1 ? 'Open' : 'See them'}
              </Link>
            }
          >
            {namesList(overdueVisits.map(v => v.rv.name))} {overdueVisits.length === 1 ? 'is' : 'are'} past the time you set to go back.
          </Notice>
        )}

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
        <section className="card month-sheet" aria-labelledby="month-heading">
          <div className="month-sheet-head">
            <h2 id="month-heading" className="kicker">
              {monthLabel(currentMonth)}
            </h2>
            <span className={`status ${sent ? 'status-done' : 'status-live'}`}>{sent ? 'Report sent' : 'In progress'}</span>
          </div>

          <p className="big-figure">
            <strong>{lead.value}</strong>
            <span>{lead.unit}</span>
          </p>
          {hourTarget && <HourTarget hours={totals.hours} target={hourTarget} month={currentMonth} />}

          <div className="figures">
            {figures.map(f => (
              <div key={f.label} className="figure">
                <strong>{f.value}</strong>
                <span>{f.label}</span>
              </div>
            ))}
          </div>

          <div className="month-sheet-foot">
            {sent ? (
              <>
                <span className="text-sm muted">Sent to your overseer.</span>
                <Link href="/field-service-report" className="btn btn-secondary btn-sm">
                  View report
                </Link>
              </>
            ) : todayLog ? (
              <>
                <span className="row text-sm muted" style={{ gap: 6 }}>
                  <Check size={16} /> Today is logged
                </span>
                <Link href={`/new-report?edit=${todayLog.id}`} className="btn btn-ghost btn-sm">
                  <Pencil size={15} /> Edit today
                </Link>
                <Link href="/field-service-report" className="btn btn-secondary btn-sm">
                  View report
                </Link>
              </>
            ) : (
              <>
                <span className="text-sm muted">You haven&apos;t logged today yet.</span>
                <Link href="/new-report" className="btn btn-primary">
                  <Plus size={18} /> Log today
                </Link>
              </>
            )}
          </div>
        </section>

        {wrapSeason && (
          <Link href="/wrap" className="wrap-teaser">
            <span className="wrap-teaser-year">{wrapYear}</span>
            <span className="wrap-teaser-text">
              <strong>Wrapped is ready.</strong>
              <span>Your year in the ministry, set to music.</span>
            </span>
            <ArrowRight size={20} />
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

          <aside className="stack" aria-label="Return visits and Bible studies">
            {visits.length > 0 && (
              <section>
                <h2 className="section-title">
                  Return visits due
                  <Link href="/return-visits" className="section-link">
                    All <ChevronRight size={15} />
                  </Link>
                </h2>
                <div className="card card-flush">
                  {dueVisits.length === 0 ? (
                    <p className="empty-state">
                      Nothing due in the next two days.
                      {nextVisit && (
                        <>
                          {' '}Next is {nextVisit.rv.name}, {formatDate(nextVisit.status.due, false)}.
                        </>
                      )}
                    </p>
                  ) : (
                    <ul className="list">
                      {dueVisits.slice(0, 5).map(({ rv, status }) => (
                        <li key={rv.id}>
                          <Link
                            href={`/return-visits/view?id=${encodeURIComponent(rv.id)}`}
                            className={`list-item${status.kind === 'overdue' ? ' list-item-alert' : ''}`}
                          >
                            <span className="list-item-body">
                              <span className="list-item-title" style={{ display: 'block' }}>{rv.name}</span>
                              <DueStatus status={status} className="mt-1" />
                            </span>
                            <ChevronRight size={18} className="muted" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            )}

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
                              {initials(student.name)}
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
