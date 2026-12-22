'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { FileDown, FileSpreadsheet, Send } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import AppShell from '@/components/shell/AppShell';
import PageHeader from '@/components/ui/PageHeader';
import MonthSwitcher from '@/components/ui/MonthSwitcher';
import Notice from '@/components/ui/Notice';
import EmptyState from '@/components/ui/EmptyState';
import HourTarget from '@/components/ui/HourTarget';
import { useApp } from '@/context/AppContext';
import { isPioneerRole, logsForMonth, monthlyHourTarget, summarizeMonth } from '@/lib/reportTotals';
import { downloadHistoryCsv, downloadReportPdf } from '@/lib/reportShare';
import { addMonths, currentMonthStr, monthLabel, monthShort, monthsEndingAt } from '@/lib/dates';
import { studiesOnLog } from '@/lib/logMetrics';

const tooltipStyle = {
  backgroundColor: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: 10,
  boxShadow: 'var(--shadow-md)',
  color: 'var(--text)',
  fontSize: 13,
};
const axisTick = { fontSize: 12, fill: 'var(--chart-axis)' };

function Delta({ now, before, label }: { now: number; before: number; label: string }) {
  const diff = Math.round((now - before) * 100) / 100;
  return (
    <span className="kpi-delta" data-trend={diff > 0 ? 'up' : diff < 0 ? 'down' : 'same'} title={`Compared with ${label}`}>
      {diff === 0 ? `Same as ${label}` : `${diff > 0 ? '+' : '−'}${Math.abs(diff)} vs ${label}`}
    </span>
  );
}

function Insights() {
  const { user, reports, sentReports, bibleStudents } = useApp();
  const [month, setMonth] = useState(currentMonthStr());
  const [error, setError] = useState('');
  const pioneer = isPioneerRole(user?.role);
  const hourTarget = monthlyHourTarget(user?.role);
  const isPast = month < currentMonthStr();
  const prevMonth = addMonths(month, -1);

  const summary = useMemo(() => summarizeMonth(month, reports, sentReports), [month, reports, sentReports]);
  const prev = useMemo(() => summarizeMonth(prevMonth, reports, sentReports).totals, [prevMonth, reports, sentReports]);
  const { totals, sent } = summary;

  // Six months up to the selected one; months sent as totals (no logs) count too.
  const trend = useMemo(
    () =>
      monthsEndingAt(month, 6).map(m => {
        const t = summarizeMonth(m, reports, sentReports).totals;
        return { name: monthShort(m), hours: t.hours, rvs: t.returnVisits, studies: t.bibleStudies, days: t.attendanceCount };
      }),
    [reports, sentReports, month],
  );

  const daily = useMemo(
    () =>
      logsForMonth(reports, month)
        .sort((a, b) => a.date.localeCompare(b.date))
        .map(r => ({ day: String(Number(r.date.slice(8))), hours: Number(r.hours) || 0, rvs: Number(r.returnVisits) || 0, studies: studiesOnLog(r) })),
    [reports, month],
  );

  const year = month.slice(0, 4);
  const yearTotals = useMemo(
    () =>
      monthsEndingAt(`${year}-12`, 12).reduce(
        (acc, m) => {
          const s = summarizeMonth(m, reports, sentReports);
          const t = s.totals;
          return {
            hours: acc.hours + t.hours,
            rvs: acc.rvs + t.returnVisits,
            days: acc.days + t.attendanceCount,
            pubs: acc.pubs + t.publications,
            monthsSent: acc.monthsSent + (s.sent ? 1 : 0),
          };
        },
        { hours: 0, rvs: 0, days: 0, pubs: 0, monthsSent: 0 },
      ),
    [reports, sentReports, year],
  );

  const kpis = [
    pioneer
      ? { label: 'Hours', value: totals.hours, before: prev.hours }
      : { label: 'Days in ministry', value: totals.attendanceCount, before: prev.attendanceCount },
    { label: 'Return visits', value: totals.returnVisits, before: prev.returnVisits },
    { label: 'Bible studies', value: totals.bibleStudies, before: prev.bibleStudies },
    pioneer
      ? { label: 'Publications', value: totals.publications, before: prev.publications }
      : { label: 'Days logged', value: summary.logCount, before: summarizeMonth(prevMonth, reports, sentReports).logCount },
  ];

  const exportPdf = () =>
    downloadReportPdf({
      name: user?.name || '',
      role: user?.role,
      month,
      totals,
      logs: logsForMonth(reports, month),
      status: sent ? 'Sent' : isPast ? 'Not sent yet' : 'In progress',
    }).catch(err => setError(`Couldn't create the PDF: ${(err as Error).message}`));

  const exportCsv = () => {
    try {
      downloadHistoryCsv(reports, sentReports, Object.fromEntries(bibleStudents.map(s => [s.id, s.name])));
    } catch (err) {
      setError(`Couldn't create the file: ${(err as Error).message}`);
    }
  };

  const nothingYet = !reports.length && !sentReports.length;

  return (
    <div className="page page-wide">
      <PageHeader
        title="Insights"
        subtitle="How your ministry is going, month by month."
        actions={
          <>
            <MonthSwitcher month={month} onChange={setMonth} />
            <button type="button" className="btn btn-secondary" onClick={exportPdf} disabled={summary.source === 'none'}>
              <FileDown size={18} /> PDF
            </button>
          </>
        }
      />

      {error && <Notice tone="error" className="mb-2">{error}</Notice>}

      {nothingYet ? (
        <div className="card">
          <EmptyState title="No activity yet" action={<Link href="/new-report" className="btn btn-primary">Log your first day</Link>}>
            Once you start logging, your trends and totals appear here.
          </EmptyState>
        </div>
      ) : (
        <div className="stack-lg">
          <section className="card card-pad-lg" aria-labelledby="kpi-heading">
            <h2 id="kpi-heading" className="kicker mb-2">
              {monthLabel(month)}
            </h2>
            <div className="kpi-row">
              {kpis.map(k => (
                <div key={k.label} className="kpi">
                  <strong className="kpi-value">{k.value}</strong>
                  <span className="kpi-label">{k.label}</span>
                  <Delta now={k.value} before={k.before} label={monthShort(prevMonth)} />
                </div>
              ))}
            </div>
          </section>

          <div className="split">
            <section className="card card-pad" aria-labelledby="trend-heading">
              <div className="card-header">
                <h2 id="trend-heading" className="card-title">
                  The last six months
                </h2>
              </div>
              <div style={{ height: 280 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trend} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={axisTick} />
                    <YAxis axisLine={false} tickLine={false} tick={axisTick} allowDecimals={false} width={36} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: 'var(--border-strong)' }} />
                    <Legend verticalAlign="top" align="right" iconType="circle" wrapperStyle={{ fontSize: 12, paddingBottom: 8 }} />
                    {pioneer && hourTarget && (
                      <ReferenceLine
                        y={hourTarget}
                        ifOverflow="extendDomain"
                        stroke="var(--chart-axis)"
                        strokeDasharray="4 4"
                        label={{ value: `${hourTarget} h target`, position: 'insideTopLeft', fill: 'var(--chart-axis)', fontSize: 11 }}
                      />
                    )}
                    {pioneer ? (
                      <Area type="monotone" name="Hours" dataKey="hours" stroke="var(--chart-1)" strokeWidth={2.5} fill="var(--chart-1)" fillOpacity={0.1} />
                    ) : (
                      <Area type="monotone" name="Days" dataKey="days" stroke="var(--chart-1)" strokeWidth={2.5} fill="var(--chart-1)" fillOpacity={0.1} />
                    )}
                    <Area type="monotone" name="Return visits" dataKey="rvs" stroke="var(--chart-2)" strokeWidth={2} fillOpacity={0} />
                    <Area type="monotone" name="Studies" dataKey="studies" stroke="var(--chart-3)" strokeWidth={2} strokeDasharray="4 4" fillOpacity={0} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="card card-pad stack" aria-labelledby="status-heading">
              <div>
                <div className="row row-between row-wrap" style={{ alignItems: 'baseline' }}>
                  <h2 id="status-heading" className="card-title">
                    {monthLabel(month)}
                  </h2>
                  <span className={`status ${sent ? 'status-done' : isPast && summary.source !== 'none' ? 'status-warn' : 'status-live'}`}>
                    {sent ? 'Sent' : isPast ? (summary.source === 'none' ? 'Nothing logged' : 'Not sent') : 'In progress'}
                  </span>
                </div>
                <p className="card-subtitle">
                  {sent
                    ? 'Report sent to your overseer.'
                    : summary.source === 'none'
                      ? 'Nothing logged this month.'
                      : isPast
                        ? 'Not sent yet. Review it and send it to your overseer.'
                        : 'In progress. Send it once the month ends.'}
                </p>
                {hourTarget && summary.source !== 'none' && (
                  <HourTarget hours={totals.hours} target={hourTarget} month={month} className="mt-2" />
                )}
                {!sent && summary.source !== 'none' && (
                  <Link href={`/new-report/preview?month=${month}`} className={`btn btn-sm mt-2 ${isPast ? 'btn-primary' : 'btn-secondary'}`}>
                    <Send size={15} /> {isPast ? 'Review & send' : 'Preview report'}
                  </Link>
                )}
              </div>
              <hr className="divider" style={{ margin: 0 }} />
              <div>
                <h3 className="kicker">{year} so far</h3>
                <div className="stat-grid mt-1" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                  {pioneer && (
                    <div className="stat">
                      <span className="stat-label">Hours</span>
                      <div className="stat-value">{Math.round(yearTotals.hours * 100) / 100}</div>
                    </div>
                  )}
                  <div className="stat">
                    <span className="stat-label">Days in ministry</span>
                    <div className="stat-value">{yearTotals.days}</div>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Return visits</span>
                    <div className="stat-value">{yearTotals.rvs}</div>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Reports sent</span>
                    <div className="stat-value">{yearTotals.monthsSent}</div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <section className="card card-pad" aria-labelledby="daily-heading">
            <div className="card-header">
              <h2 id="daily-heading" className="card-title">
                Day by day in {monthLabel(month)}
              </h2>
            </div>
            {daily.length ? (
              <div style={{ height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={daily} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={axisTick} />
                    <YAxis axisLine={false} tickLine={false} tick={axisTick} allowDecimals={false} width={36} />
                    <Tooltip cursor={{ fill: 'var(--primary-soft)' }} contentStyle={tooltipStyle} labelFormatter={d => `Day ${d}`} />
                    <Legend verticalAlign="top" align="right" iconType="circle" wrapperStyle={{ fontSize: 12, paddingBottom: 8 }} />
                    {pioneer && <Bar name="Hours" dataKey="hours" fill="var(--chart-1)" radius={[3, 3, 0, 0]} maxBarSize={28} />}
                    <Bar name="Return visits" dataKey="rvs" fill="var(--chart-2)" radius={[3, 3, 0, 0]} maxBarSize={28} />
                    <Bar name="Studies" dataKey="studies" fill="var(--chart-3)" radius={[3, 3, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="empty-state">{summary.source === 'sent' ? 'This month was sent as totals, without daily logs.' : 'No daily logs this month.'}</p>
            )}
          </section>

          <section className="card card-pad row row-wrap" style={{ gap: 16 }}>
            <div className="grow" style={{ flexBasis: 240 }}>
              <h2 className="card-title">Download your history</h2>
              <p className="card-subtitle">Every daily log and monthly total as a CSV file, for spreadsheets or your own records.</p>
            </div>
            <button type="button" className="btn btn-secondary" onClick={exportCsv}>
              <FileSpreadsheet size={18} /> Download CSV
            </button>
          </section>
        </div>
      )}
    </div>
  );
}

export default function AnalysisPage() {
  return (
    <AppShell>
      <Insights />
    </AppShell>
  );
}
