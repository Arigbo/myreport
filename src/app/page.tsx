'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { AlertCircle, BookOpen, CalendarDays, CheckCircle2, ChevronRight, Clock, FileText, Plus, Send, Sparkles, Users } from 'lucide-react';
import LayoutWrapper from '@/components/LayoutWrapper';
import { useApp } from '@/context/AppContext';
import { isPioneerRole, summarizeMonth } from '@/lib/reportTotals';
import { addMonths, currentMonthStr, formatDate, monthLabel, todayStr } from '@/lib/dates';
import { formatRange, latestSession } from '@/lib/study';

export default function Dashboard() {
  const { user, reports, sentReports, bibleStudents } = useApp();

  const currentMonth = currentMonthStr();
  const lastMonth = addMonths(currentMonth, -1);
  const today = todayStr();
  const weekday = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const pioneer = isPioneerRole(user?.role);

  const { totals, sent } = useMemo(() => summarizeMonth(currentMonth, reports, sentReports), [currentMonth, reports, sentReports]);
  const last = useMemo(() => summarizeMonth(lastMonth, reports, sentReports), [lastMonth, reports, sentReports]);
  const lastMonthUnsent = !last.sent && last.source === 'logs';

  const monthReports = reports.filter(r => r.date.startsWith(currentMonth));
  const hasEntryToday = reports.some(r => r.date === today);
  const studiesToday = bibleStudents.filter(s => s.meetingDays?.includes(weekday));
  const hasOverseerContact = !!(user?.overseerEmail || user?.overseerPhone);
  // Show the year in review from December through January.
  const now = new Date();
  const wrapSeason = now.getMonth() === 11 || now.getMonth() === 0;
  const wrapYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();

  const stats = [
    pioneer
      ? { label: 'Hours', value: totals.hours, icon: Clock, color: '#8b5cf6' }
      : { label: 'Days in ministry', value: totals.attendanceCount, icon: CalendarDays, color: '#8b5cf6' },
    { label: 'Return visits', value: totals.returnVisits, icon: Users, color: '#a78bfa' },
    { label: 'Bible studies', value: totals.bibleStudies, icon: BookOpen, color: '#c084fc' },
    pioneer
      ? { label: 'Publications', value: totals.publications, icon: FileText, color: '#ddd6fe' }
      : { label: 'Students', value: bibleStudents.length, icon: Users, color: '#ddd6fe' },
  ];

  return (
    <LayoutWrapper>
      <header style={{ marginBottom: '32px' }}>
        <h2 style={{ fontSize: '2rem', marginBottom: '8px' }}>Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''}!</h2>
        <p style={{ color: 'var(--text-muted)' }}>Your field service for {monthLabel(currentMonth)}.</p>
      </header>

      <div
        className="card"
        style={{
          minHeight: '200px',
          marginBottom: '32px',
          backgroundImage: 'url(/dashboard_hero_1778425330141.png)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          padding: '36px 5%',
        }}
      >
        <div style={{ position: 'relative', zIndex: 1, color: 'white' }}>
          <h3 style={{ fontSize: '1.75rem', marginBottom: '8px', color: 'white' }}>Your Service, Simplified.</h3>
          <p style={{ opacity: 0.92, maxWidth: '420px' }}>Log each day in seconds. At the end of the month, send your report to your overseer by email or WhatsApp in one tap.</p>
        </div>
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to right, rgba(124, 58, 237, 0.85), transparent)' }} />
      </div>

      {lastMonthUnsent && (
        <div className="card" style={{ backgroundColor: '#f5f3ff', border: '1px solid #ddd6fe', marginBottom: '24px', display: 'flex', flexWrap: 'wrap', gap: '16px', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <Send color="var(--primary)" />
            <div>
              <h4 style={{ color: '#5b21b6', marginBottom: '4px' }}>{monthLabel(lastMonth)} is ready to send</h4>
              <p style={{ fontSize: '0.875rem', color: '#6d28d9' }}>You logged {last.logCount} day{last.logCount === 1 ? '' : 's'}. Send the report to your overseer.</p>
            </div>
          </div>
          <Link href={`/new-report/preview?month=${lastMonth}`} className="btn btn-primary">Send report</Link>
        </div>
      )}

      {!hasOverseerContact && (
        <div className="card" style={{ backgroundColor: '#fff7ed', border: '1px solid #ffedd5', marginBottom: '24px', display: 'flex', flexWrap: 'wrap', gap: '16px', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <AlertCircle color="#f97316" />
            <div>
              <h4 style={{ color: '#9a3412', marginBottom: '4px' }}>Add your group overseer</h4>
              <p style={{ fontSize: '0.875rem', color: '#c2410c' }}>Save their email or WhatsApp number so sending your report takes one tap.</p>
            </div>
          </div>
          <Link href="/settings" className="btn" style={{ backgroundColor: '#f97316', color: 'white' }}>Go to settings</Link>
        </div>
      )}

      {wrapSeason && (
        <Link
          href="/wrap"
          className="card"
          style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24, background: 'linear-gradient(120deg, #1e1b4b, #6d28d9 60%, #c026d3)', color: 'white', textDecoration: 'none' }}
        >
          <Sparkles size={28} style={{ flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <h4 style={{ color: 'white', marginBottom: 2 }}>Your {wrapYear} Wrapped is here</h4>
            <p style={{ fontSize: '0.875rem', opacity: 0.85 }}>A look back at your year in the ministry, with music.</p>
          </div>
          <ChevronRight size={20} />
        </Link>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px', marginBottom: '32px' }}>
        {stats.map(stat => (
          <div key={stat.label} className="glass card" style={{ display: 'flex', alignItems: 'center', gap: '20px', borderLeft: `4px solid ${stat.color}`, margin: 0 }}>
            <div style={{ padding: '12px', borderRadius: '12px', backgroundColor: `${stat.color}15`, color: stat.color }}>
              <stat.icon size={28} />
            </div>
            <div>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', fontWeight: 500 }}>{stat.label}</p>
              <p style={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid-responsive-2-1">
        <section>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '1.25rem' }}>Recent activity</h3>
            <Link href="/field-service-report" style={{ color: 'var(--primary)', fontSize: '0.875rem', fontWeight: 600, display: 'flex', alignItems: 'center' }}>
              View all <ChevronRight size={16} />
            </Link>
          </div>

          <div className="glass card" style={{ padding: 0, overflow: 'hidden' }}>
            {monthReports.length > 0 ? (
              <ul style={{ listStyle: 'none' }}>
                {monthReports.slice(0, 5).map((report, i) => (
                  <li key={report.id} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 20px', borderTop: i ? '1px solid var(--border)' : 'none' }}>
                    <span style={{ fontWeight: 600, flex: 1 }}>{formatDate(report.date, false)}</span>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                      {report.attendance
                        ? [
                            pioneer ? `${report.hours || 0} h` : null,
                            `${report.returnVisits || 0} RV`,
                            `${Object.keys(report.studentStudyCounts || {}).length || report.bibleStudies || 0} BS`,
                          ]
                            .filter(Boolean)
                            .join(' · ')
                        : 'No service'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div style={{ padding: '48px 24px', textAlign: 'center' }}>
                <p style={{ color: 'var(--text-muted)' }}>Nothing logged yet this month.</p>
                <Link href="/new-report" className="btn btn-primary" style={{ marginTop: '18px' }}>Add your first entry</Link>
              </div>
            )}
          </div>

          {studiesToday.length > 0 && (
            <>
              <h3 style={{ fontSize: '1.25rem', margin: '28px 0 16px' }}>Studies on {weekday}s</h3>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {studiesToday.map(student => {
                  const latest = latestSession(student);
                  return (
                    <li key={student.id}>
                      <Link href={`/students/view?id=${encodeURIComponent(student.id)}`} className="glass card" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px', margin: 0 }}>
                        <BookOpen size={20} color="var(--primary)" style={{ flexShrink: 0 }} />
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <strong>{student.name}</strong>
                          <span style={{ display: 'block', fontSize: '0.8125rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {latest ? `Start from ${latest.unit !== 'Other' ? `${latest.unit} ` : ''}${latest.stop} · ${latest.materialTitle}` : 'No studies recorded yet'}
                          </span>
                        </span>
                        <ChevronRight size={18} color="var(--text-muted)" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>

        <section>
          <h3 style={{ fontSize: '1.25rem', marginBottom: '16px' }}>This month</h3>
          <div className="gradient-bg card" style={{ position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'relative', zIndex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                {sent ? <CheckCircle2 size={20} /> : <Clock size={20} />}
                <span style={{ fontWeight: 600 }}>Report status</span>
              </div>
              <p style={{ fontSize: '1.125rem', marginBottom: '20px' }}>{sent ? 'Sent to your overseer' : 'Collecting your daily logs'}</p>
              <Link href="/field-service-report" className="btn" style={{ backgroundColor: 'white', color: 'var(--primary)', width: '100%' }}>
                View report
              </Link>
            </div>
          </div>

          {!hasEntryToday && !sent && (
            <div className="glass card" style={{ marginTop: '20px', border: '1px dashed var(--primary)' }}>
              <h4 style={{ fontSize: '1rem', marginBottom: '8px' }}>Today&apos;s entry</h4>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '16px' }}>You haven&apos;t logged today yet.</p>
              <Link href="/new-report" className="btn btn-primary" style={{ width: '100%' }}>
                <Plus size={18} /> Log today
              </Link>
            </div>
          )}

          {hasEntryToday && (
            <div className="glass card" style={{ marginTop: '20px', backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }}>
              <h4 style={{ fontSize: '1rem', marginBottom: '8px', color: '#166534' }}>Today is logged</h4>
              <p style={{ fontSize: '0.875rem', color: '#15803d', marginBottom: '16px' }}>You can still change it if something comes up later.</p>
              <Link
                href={`/new-report?edit=${reports.find(r => r.date === today)?.id}`}
                className="btn btn-outline"
                style={{ width: '100%', borderColor: '#166534', color: '#166534' }}
              >
                Edit today
              </Link>
            </div>
          )}

          {bibleStudents.some(s => s.sessions?.length) && (
            <div className="glass card" style={{ marginTop: '20px' }}>
              <h4 style={{ fontSize: '1rem', marginBottom: '12px' }}>Latest studies</h4>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {bibleStudents
                  .map(s => ({ s, latest: latestSession(s) }))
                  .filter(x => x.latest)
                  .sort((a, b) => b.latest!.date.localeCompare(a.latest!.date))
                  .slice(0, 3)
                  .map(({ s, latest }) => (
                    <li key={s.id} style={{ fontSize: '0.875rem' }}>
                      <Link href={`/students/view?id=${encodeURIComponent(s.id)}`} style={{ fontWeight: 600 }}>{s.name}</Link>
                      <span style={{ display: 'block', color: 'var(--text-muted)' }}>{latest!.materialTitle}, {formatRange(latest!)}</span>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </LayoutWrapper>
  );
}
