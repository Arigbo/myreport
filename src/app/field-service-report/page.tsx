'use client';

import React, { useState, useEffect, useMemo } from 'react';
import LayoutWrapper from '@/components/LayoutWrapper';
import { useApp } from '@/context/AppContext';
import Link from 'next/link';
import {
  Trash2, Calendar, FileText, Edit2, CalendarDays,
  PlusCircle, CheckCircle2, AlertCircle, Clock, Users, BookOpen, Lock
} from 'lucide-react';
import MonthPicker from '@/components/MonthPicker';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';

export default function FieldServiceReport() {
  const { reports, deleteReport, user, fbUser, isMonthLocked, sentMonths } = useApp();
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Sent report details for the selected month (fetched from Firestore)
  const [sentReportData, setSentReportData] = useState<any | null>(null);

  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const isPastMonth = selectedMonth < currentMonthStr;
  const isSent = sentMonths.includes(selectedMonth);

  // Fetch the sent_report document for the selected month to display its totals
  useEffect(() => {
    if (!fbUser || !isSent) {
      setSentReportData(null);
      return;
    }
    const fetchSentReport = async () => {
      const q = query(
        collection(db, 'sent_reports'),
        where('userId', '==', fbUser.uid),
        where('month', '==', selectedMonth)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        setSentReportData(snap.docs[0].data());
      } else {
        setSentReportData(null);
      }
    };
    fetchSentReport();
  }, [fbUser, isSent, selectedMonth]);

  const filteredReports = reports
    .filter(r => r.date.startsWith(selectedMonth))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const monthOptions = useMemo(() => {
    const opts = [];
    const now = new Date();
    for (let i = 0; i < 24; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      opts.push(d.toISOString().slice(0, 7));
    }
    return opts;
  }, []);

  // Totals from daily logs (for current month or past months with daily logs)
  const dailyTotals = useMemo(() => {
    return filteredReports.reduce((acc, curr) => ({
      hours: acc.hours + (curr.hours || 0),
      returnVisits: acc.returnVisits + (curr.returnVisits || 0),
      bibleStudies: Math.max(acc.bibleStudies, curr.bibleStudies || 0),
      publications: acc.publications + (curr.publications || 0),
      attendanceCount: acc.attendanceCount + (curr.attendanceCount || (curr.attendance ? 1 : 0))
    }), { hours: 0, returnVisits: 0, bibleStudies: 0, publications: 0, attendanceCount: 0 });
  }, [filteredReports]);

  // Display totals: prefer the finalized sent_report totals, fall back to daily calculations
  const displayTotals = isSent && sentReportData?.totals
    ? {
        hours: sentReportData.totals.hours || 0,
        returnVisits: sentReportData.totals.returnVisits || 0,
        bibleStudies: sentReportData.totals.bibleStudies || 0,
        publications: sentReportData.totals.publications || 0,
        attendanceCount: sentReportData.totals.attendanceCount || 0,
      }
    : dailyTotals;

  const monthLabel = new Date(selectedMonth + '-02').toLocaleString('default', { month: 'long', year: 'numeric' });

  return (
    <LayoutWrapper>
      <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
        <header style={{ marginBottom: '40px', display: 'flex', flexWrap: 'wrap', gap: '16px', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: '1.75rem' }}>Field Service Report</h2>
            <p style={{ color: 'var(--text-muted)' }}>Daily record of your ministry activity.</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <button
              onClick={() => setIsPickerOpen(true)}
              style={{ padding: '10px 24px', borderRadius: '12px', border: '1px solid var(--border)', fontWeight: 600, backgroundColor: 'white', color: 'var(--primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              <Calendar size={18} /> {monthLabel}
            </button>
            <Link href="/new-report" className="btn btn-primary" style={{ gap: '8px' }}>
              <PlusCircle size={18} /> New Report
            </Link>
          </div>
        </header>

        {isPickerOpen && (
          <MonthPicker
            currentMonth={selectedMonth}
            onChange={setSelectedMonth}
            onClose={() => setIsPickerOpen(false)}
          />
        )}

        {/* Month Summary + Status */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px', marginBottom: '40px' }}>
          <div className="glass card" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', marginBottom: '4px' }}>Month Summary</h3>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                  Totals for {monthLabel}
                </p>
              </div>
              <div style={{
                padding: '6px 12px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 600,
                backgroundColor: isSent ? '#dcfce7' : '#fff7ed',
                color: isSent ? '#166534' : '#c2410c',
                display: 'flex', alignItems: 'center', gap: '6px'
              }}>
                {isSent ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                {isSent ? 'Report Sent' : 'Not Sent Yet'}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px', marginBottom: '24px' }}>
              {[
                { icon: <Clock size={14} />, label: 'Hours', value: user?.role === 'baptised' ? '-' : displayTotals.hours },
                { icon: <Users size={14} />, label: 'Return Visits', value: displayTotals.returnVisits },
                { icon: <BookOpen size={14} />, label: 'Bible Studies', value: displayTotals.bibleStudies },
                { icon: <CalendarDays size={14} />, label: 'Days in Ministry', value: displayTotals.attendanceCount },
              ].map(stat => (
                <div key={stat.label} style={{ padding: '16px', backgroundColor: 'var(--secondary)', borderRadius: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '0.75rem', marginBottom: '4px' }}>
                    {stat.icon} {stat.label}
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{stat.value}</div>
                </div>
              ))}
            </div>

            {/* Status message — no manual send button, current month is auto-sent */}
            {isSent ? (
              <div style={{ textAlign: 'center', padding: '14px', borderRadius: '12px', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d', fontSize: '0.875rem', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                <Lock size={16} /> This report has been finalized and sent.
              </div>
            ) : !isPastMonth ? (
              <div style={{ padding: '14px', borderRadius: '12px', backgroundColor: '#e0f2fe', border: '1px solid #bae6fd', fontSize: '0.875rem', color: '#0369a1', lineHeight: '1.5' }}>
                <strong>Current month in progress.</strong> Your daily logs are being collected. This report will be automatically sent to your overseer on the <strong>1st of next month</strong>.
              </div>
            ) : (
              /* Past month, not yet sent — direct them to create a summary via New Report */
              <div style={{ padding: '14px', borderRadius: '12px', backgroundColor: '#fff7ed', border: '1px solid #ffedd5', fontSize: '0.875rem', color: '#9a3412', lineHeight: '1.5' }}>
                <strong>No report sent for this month.</strong> To submit a past month report, go to{' '}
                <Link href="/new-report" style={{ color: '#7c3aed', fontWeight: 700 }}>New Report</Link>,
                select a date in {monthLabel}, and choose <strong>Monthly Summary</strong>.
              </div>
            )}
          </div>

          {/* Instructions panel */}
          <div className="glass card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'center', backgroundColor: '#f0f9ff', border: '1px solid #bae6fd' }}>
            <div style={{ display: 'flex', gap: '16px' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '12px', backgroundColor: 'white', color: '#0369a1', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <AlertCircle size={24} />
              </div>
              <div>
                <h4 style={{ color: '#0c4a6e', marginBottom: '8px' }}>How Reporting Works</h4>
                <ul style={{ fontSize: '0.875rem', color: '#0369a1', lineHeight: '1.7', paddingLeft: '16px', margin: 0 }}>
                  <li><strong>Current month:</strong> Log daily activity. Auto-sent on the 1st.</li>
                  <li><strong>Past month (no logs):</strong> Use New Report → Monthly Summary.</li>
                  <li><strong>Sent reports:</strong> Locked. Contact overseer for changes.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Daily logs table */}
        <div className="glass card" style={{ padding: 0, overflowX: 'auto' }}>
          {filteredReports.length > 0 ? (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)', backgroundColor: 'var(--secondary)' }}>
                  <th style={{ padding: '16px 24px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>Date</th>
                  <th style={{ padding: '16px 24px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>Attendance</th>
                  <th style={{ padding: '16px 24px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>Hours</th>
                  <th style={{ padding: '16px 24px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>RV</th>
                  <th style={{ padding: '16px 24px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>BS</th>
                  <th style={{ padding: '16px 24px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>Pubs</th>
                  <th style={{ padding: '16px 24px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredReports.map((report) => (
                  <tr key={report.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '16px 24px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Calendar size={16} color="var(--primary)" />
                        {new Date(report.date).toLocaleDateString()}
                      </div>
                    </td>
                    <td style={{ padding: '16px 24px' }}>
                      <span style={{ padding: '4px 8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600, backgroundColor: report.attendance ? '#dcfce7' : '#fee2e2', color: report.attendance ? '#166534' : '#991b1b' }}>
                        {report.attendance ? 'Yes' : 'No'}
                      </span>
                    </td>
                    <td style={{ padding: '16px 24px' }}>{user?.role === 'baptised' ? '-' : report.hours}</td>
                    <td style={{ padding: '16px 24px' }}>{report.returnVisits}</td>
                    <td style={{ padding: '16px 24px' }}>{report.bibleStudies}</td>
                    <td style={{ padding: '16px 24px' }}>{user?.role === 'baptised' ? '-' : report.publications}</td>
                    <td style={{ padding: '16px 24px' }}>
                      {!isMonthLocked(report.date) ? (
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <Link href={`/new-report?edit=${report.id}`} style={{ color: 'var(--primary)', background: 'none', padding: '4px' }} title="Edit">
                            <Edit2 size={18} />
                          </Link>
                          <button onClick={() => setDeleteConfirmId(report.id)} style={{ color: '#ef4444', background: 'none', padding: '4px' }} title="Delete">
                            <Trash2 size={18} />
                          </button>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Lock size={12} /> Locked
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : isSent && sentReportData ? (
            /* No daily logs but there IS a sent summary report — show it */
            <div style={{ padding: '40px' }}>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '20px', textAlign: 'center' }}>
                This report was submitted as a <strong>Monthly Summary</strong> (no daily logs recorded).
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '16px', maxWidth: '600px', margin: '0 auto' }}>
                {[
                  { label: 'Days in Ministry', value: sentReportData.totals?.attendanceCount ?? 0 },
                  { label: 'Hours', value: sentReportData.totals?.hours ?? 0 },
                  { label: 'Return Visits', value: sentReportData.totals?.returnVisits ?? 0 },
                  { label: 'Bible Studies', value: sentReportData.totals?.bibleStudies ?? 0 },
                  { label: 'Publications', value: sentReportData.totals?.publications ?? 0 },
                ].map(stat => (
                  <div key={stat.label} style={{ padding: '20px', backgroundColor: 'var(--secondary)', borderRadius: '12px', textAlign: 'center' }}>
                    <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>{stat.label}</span>
                    <span style={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</span>
                  </div>
                ))}
              </div>
              <p style={{ textAlign: 'center', marginTop: '20px', fontSize: '0.8125rem', color: '#15803d', fontWeight: 600 }}>
                ✅ Sent to: {sentReportData.overseerEmail}
              </p>
            </div>
          ) : (
            <div style={{ padding: '80px', textAlign: 'center' }}>
              <FileText size={48} color="var(--border)" style={{ marginBottom: '16px' }} />
              <p style={{ color: 'var(--text-muted)', marginBottom: '16px' }}>No reports for this month.</p>
              {isPastMonth && !isSent && (
                <Link href="/new-report" className="btn btn-primary" style={{ fontSize: '0.875rem' }}>
                  Submit Past Month Report
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Delete confirm modal */}
        {deleteConfirmId && (
          <div className="animate-fade" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
            <div className="glass card" style={{ maxWidth: '400px', width: '90%', padding: '32px', textAlign: 'center' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', backgroundColor: '#fee2e2', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
                <Trash2 size={32} />
              </div>
              <h3 style={{ marginBottom: '12px' }}>Delete Report?</h3>
              <p style={{ color: 'var(--text-muted)', marginBottom: '32px' }}>This action cannot be undone.</p>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button onClick={() => setDeleteConfirmId(null)} className="btn btn-outline" style={{ flex: 1 }}>Cancel</button>
                <button onClick={() => { deleteReport(deleteConfirmId); setDeleteConfirmId(null); }} className="btn btn-primary" style={{ flex: 1, backgroundColor: '#ef4444', borderColor: '#ef4444' }}>Delete</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </LayoutWrapper>
  );
}
