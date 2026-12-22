'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Calendar, CheckCircle2, Clock, Download, FileSpreadsheet, PieChart, Send, TrendingUp } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import LayoutWrapper from '@/components/LayoutWrapper';
import MonthPicker from '@/components/MonthPicker';
import { useApp } from '@/context/AppContext';
import { isPioneerRole, logsForMonth, summarizeMonth } from '@/lib/reportTotals';
import { downloadHistoryCsv, downloadReportPdf } from '@/lib/reportShare';
import { currentMonthStr, monthLabel, monthShort, monthsEndingAt } from '@/lib/dates';

const tooltipStyle = { backgroundColor: 'white', borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' };

export default function AnalysisPage() {
  const { user, reports, sentReports, bibleStudents } = useApp();
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr());
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [error, setError] = useState('');
  const pioneer = isPioneerRole(user?.role);

  const summary = useMemo(() => summarizeMonth(selectedMonth, reports, sentReports), [selectedMonth, reports, sentReports]);
  const { totals, sent } = summary;
  const isPast = selectedMonth < currentMonthStr();

  // Six months up to the selected one; months sent as totals (no logs) count too.
  const trendsData = useMemo(
    () =>
      monthsEndingAt(selectedMonth, 6).map(m => {
        const t = summarizeMonth(m, reports, sentReports).totals;
        return { name: monthShort(m), hours: t.hours, rvs: t.returnVisits, studies: t.bibleStudies, days: t.attendanceCount };
      }),
    [reports, sentReports, selectedMonth],
  );

  const dailyData = useMemo(
    () =>
      logsForMonth(reports, selectedMonth)
        .sort((a, b) => a.date.localeCompare(b.date))
        .map(r => ({
          day: String(Number(r.date.slice(8))),
          hours: r.hours || 0,
          rvs: r.returnVisits || 0,
          studies: Object.keys(r.studentStudyCounts || {}).length || r.bibleStudies || 0,
        })),
    [reports, selectedMonth],
  );

  const yearTotals = useMemo(() => {
    const year = selectedMonth.slice(0, 4);
    return monthsEndingAt(`${year}-12`, 12).reduce(
      (acc, m) => {
        const t = summarizeMonth(m, reports, sentReports).totals;
        return { hours: acc.hours + t.hours, rvs: acc.rvs + t.returnVisits, days: acc.days + t.attendanceCount };
      },
      { hours: 0, rvs: 0, days: 0 },
    );
  }, [reports, sentReports, selectedMonth]);

  const stats = [
    pioneer ? { label: 'Hours', value: totals.hours } : { label: 'Days in ministry', value: totals.attendanceCount },
    { label: 'Bible studies', value: totals.bibleStudies },
    { label: 'Return visits', value: totals.returnVisits },
    pioneer ? { label: 'Publications', value: totals.publications } : { label: 'Days logged', value: summary.logCount },
  ];

  const exportPdf = () =>
    downloadReportPdf({
      name: user?.name || '',
      role: user?.role,
      month: selectedMonth,
      totals,
      logs: logsForMonth(reports, selectedMonth),
      status: sent ? 'Sent' : isPast ? 'Not sent yet' : 'In progress',
    }).catch(err => setError(`Couldn't create the PDF: ${(err as Error).message}`));

  const exportCsv = () => {
    try {
      downloadHistoryCsv(reports, sentReports, Object.fromEntries(bibleStudents.map(s => [s.id, s.name])));
    } catch (err) {
      setError(`Couldn't create the file: ${(err as Error).message}`);
    }
  };

  return (
    <LayoutWrapper>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        <header style={{ marginBottom: '32px', display: 'flex', flexWrap: 'wrap', gap: '16px', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: '2rem', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <BarChart3 size={32} color="var(--primary)" /> Ministry Analysis
            </h2>
            <p style={{ color: 'var(--text-muted)' }}>Trends and summaries of your field service.</p>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              onClick={() => setIsPickerOpen(true)}
              style={{ padding: '10px 20px', borderRadius: '12px', border: '1px solid var(--border)', fontWeight: 600, backgroundColor: 'white', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              <Calendar size={18} /> {monthLabel(selectedMonth)}
            </button>
            <button onClick={exportPdf} className="btn btn-primary">
              <Download size={18} /> Export PDF
            </button>
          </div>
        </header>

        {isPickerOpen && <MonthPicker currentMonth={selectedMonth} onChange={setSelectedMonth} onClose={() => setIsPickerOpen(false)} />}
        {error && <div className="notice error" style={{ marginBottom: 20 }}>{error}</div>}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px', marginBottom: '32px' }}>
          <div className="glass card" style={{ padding: '24px', margin: 0 }}>
            <h4 style={{ color: 'var(--text-muted)', fontSize: '0.8125rem', marginBottom: '14px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {monthLabel(selectedMonth)} totals
            </h4>
            <div className="grid-responsive-1-1" style={{ gap: 16 }}>
              {stats.map(s => (
                <div key={s.label}>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{s.label}</p>
                  <p style={{ fontSize: '1.5rem', fontWeight: 700 }}>{s.value}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="glass card" style={{ padding: '24px', margin: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ padding: '8px', borderRadius: '8px', backgroundColor: sent ? '#dcfce7' : 'var(--secondary)', color: sent ? '#166534' : 'var(--primary)' }}>
                {sent ? <CheckCircle2 size={24} /> : <Clock size={24} />}
              </div>
              <div>
                <p style={{ fontWeight: 600, fontSize: '1.125rem' }}>{sent ? 'Sent' : isPast ? 'Not sent yet' : 'In progress'}</p>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                  {sent
                    ? 'You marked this month’s report as sent.'
                    : isPast
                      ? 'Send it to your overseer by email or WhatsApp.'
                      : 'Send it once the month ends.'}
                </p>
              </div>
            </div>
            {!sent && summary.source !== 'none' && (
              <Link href={`/new-report/preview?month=${selectedMonth}`} className={`btn btn-sm ${isPast ? 'btn-primary' : 'btn-ghost'}`} style={{ alignSelf: 'flex-start' }}>
                <Send size={15} /> Send report
              </Link>
            )}
          </div>

          <div className="glass card" style={{ padding: '24px', margin: 0 }}>
            <h4 style={{ color: 'var(--text-muted)', fontSize: '0.8125rem', marginBottom: '14px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {selectedMonth.slice(0, 4)} so far
            </h4>
            <div className="grid-responsive-1-1" style={{ gap: 16 }}>
              {pioneer && (
                <div>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Hours</p>
                  <p style={{ fontSize: '1.5rem', fontWeight: 700 }}>{Math.round(yearTotals.hours * 100) / 100}</p>
                </div>
              )}
              <div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Days in ministry</p>
                <p style={{ fontSize: '1.5rem', fontWeight: 700 }}>{yearTotals.days}</p>
              </div>
              <div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Return visits</p>
                <p style={{ fontSize: '1.5rem', fontWeight: 700 }}>{yearTotals.rvs}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid-responsive-2-1" style={{ gap: '24px', marginBottom: '32px' }}>
          <div className="glass card" style={{ padding: '28px', margin: 0 }}>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <TrendingUp size={20} color="var(--primary)" /> 6-month trends
            </h3>
            <div style={{ height: '300px', width: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendsData}>
                  <defs>
                    <linearGradient id="colorMain" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9ca3af' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9ca3af' }} allowDecimals={false} width={32} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend verticalAlign="top" align="right" iconType="circle" />
                  {pioneer ? (
                    <Area type="monotone" name="Hours" dataKey="hours" stroke="#8b5cf6" strokeWidth={3} fill="url(#colorMain)" />
                  ) : (
                    <Area type="monotone" name="Days" dataKey="days" stroke="#8b5cf6" strokeWidth={3} fill="url(#colorMain)" />
                  )}
                  <Area type="monotone" name="Return visits" dataKey="rvs" stroke="#a78bfa" strokeWidth={3} fillOpacity={0} />
                  <Area type="monotone" name="Studies" dataKey="studies" stroke="#c084fc" strokeWidth={2} strokeDasharray="4 4" fillOpacity={0} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass card" style={{ padding: '28px', margin: 0 }}>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <PieChart size={20} color="var(--primary)" /> Daily activity
            </h3>
            <div style={{ height: '300px', width: '100%' }}>
              {dailyData.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#9ca3af' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#9ca3af' }} allowDecimals={false} width={28} />
                    <Tooltip cursor={{ fill: 'var(--secondary)' }} contentStyle={tooltipStyle} />
                    {pioneer && <Bar name="Hours" dataKey="hours" fill="#8b5cf6" radius={[4, 4, 0, 0]} />}
                    <Bar name="Return visits" dataKey="rvs" fill="#a78bfa" radius={[4, 4, 0, 0]} />
                    {!pioneer && <Bar name="Studies" dataKey="studies" fill="#c084fc" radius={[4, 4, 0, 0]} />}
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="empty-state" style={{ paddingTop: 110 }}>No daily logs this month.</p>
              )}
            </div>
          </div>
        </div>

        <div className="card" style={{ backgroundColor: 'var(--secondary)', border: '1px dashed var(--primary)', textAlign: 'center', padding: '36px' }}>
          <p style={{ fontWeight: 600, fontSize: '1.125rem', marginBottom: '8px' }}>Need a deeper dive?</p>
          <p style={{ color: 'var(--text-muted)', marginBottom: '20px' }}>Download every daily log and monthly total as a CSV file for spreadsheets.</p>
          <button className="btn btn-outline" style={{ margin: '0 auto' }} onClick={exportCsv} disabled={!reports.length && !sentReports.length}>
            <FileSpreadsheet size={18} /> Download CSV history
          </button>
        </div>
      </div>
    </LayoutWrapper>
  );
}
