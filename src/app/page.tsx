'use client';

import React, { useState, useEffect } from 'react';
import LayoutWrapper from '@/components/LayoutWrapper';
import { useApp } from '@/context/AppContext';
import { BookOpen, Clock, Users, FileText, CheckCircle2, ChevronRight, Send, AlertCircle, Plus } from 'lucide-react';
import Link from 'next/link';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';

export default function Dashboard() {
  const { user, fbUser, reports } = useApp();
  const [isSent, setIsSent] = useState(false);

  const currentMonth = new Date().toISOString().slice(0, 7);
  const today = new Date().toISOString().split('T')[0];
  
  useEffect(() => {
    const checkSentStatus = async () => {
      if (fbUser) {
        const q = query(collection(db, 'sent_reports'), where('userId', '==', fbUser.uid), where('month', '==', currentMonth));
        const snap = await getDocs(q);
        setIsSent(!snap.empty);
      }
    };
    checkSentStatus();
  }, [fbUser, currentMonth]);

  const monthReports = reports.filter(r => r.date.startsWith(currentMonth));
  const hasEntryToday = reports.some(r => r.date === today);
  
  const totals = monthReports.reduce((acc, curr) => ({
    hours: acc.hours + curr.hours,
    returnVisits: acc.returnVisits + curr.returnVisits,
    bibleStudies: Math.max(acc.bibleStudies, curr.bibleStudies),
    publications: acc.publications + curr.publications,
    attendance: acc.attendance || curr.attendance
  }), { hours: 0, returnVisits: 0, bibleStudies: 0, publications: 0, attendance: false });

  const stats = [
    { label: 'Hours', value: user?.role === 'baptised' ? '-' : totals.hours, icon: Clock, color: '#8b5cf6' },
    { label: 'Return Visits', value: totals.returnVisits, icon: Users, color: '#a78bfa' },
    { label: 'Bible Studies', value: totals.bibleStudies, icon: BookOpen, color: '#c084fc' },
    { label: 'Publications', value: totals.publications, icon: FileText, color: '#ddd6fe' },
  ];

  return (
    <LayoutWrapper>
      <header style={{ marginBottom: '40px' }}>
        <h2 style={{ fontSize: '2rem', marginBottom: '8px' }}>Welcome back, {user?.name || 'Publisher'}!</h2>
        <p style={{ color: 'var(--text-muted)' }}>Here's your field service summary for {new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}.</p>
      </header>

      <div className="card" style={{ 
        height: '240px', 
        marginBottom: '40px', 
        backgroundImage: 'url(/dashboard_hero_1778425330141.png)', 
        backgroundSize: 'cover', 
        backgroundPosition: 'center',
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        padding: '0 40px'
      }}>
        <div style={{ position: 'relative', zIndex: 1, color: 'white' }}>
          <h3 style={{ fontSize: '1.75rem', marginBottom: '8px', color: 'white' }}>Your Service, Simplified.</h3>
          <p style={{ opacity: 0.9, maxWidth: '400px' }}>Automatic reports are sent at the end of every month. Focus on your ministry, we handle the rest.</p>
        </div>
        <div style={{ 
          position: 'absolute', 
          top: 0, 
          left: 0, 
          width: '100%', 
          height: '100%', 
          background: 'linear-gradient(to right, rgba(124, 58, 237, 0.8), transparent)' 
        }}></div>
      </div>

      {!user?.overseerEmail && (
        <div className="card" style={{ backgroundColor: '#fff7ed', border: '1px solid #ffedd5', marginBottom: '32px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <AlertCircle color="#f97316" />
            <div>
              <h4 style={{ color: '#9a3412', marginBottom: '4px' }}>Complete Your Setup</h4>
              <p style={{ fontSize: '0.875rem', color: '#c2410c' }}>Add your Group Overseer's email to enable automated reporting.</p>
            </div>
          </div>
          <Link href="/settings" className="btn" style={{ backgroundColor: '#f97316', color: 'white' }}>
            Go to Settings
          </Link>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '24px', marginBottom: '40px' }}>
        {stats.map((stat, i) => (
          <div key={i} className="glass card" style={{ display: 'flex', alignItems: 'center', gap: '20px', borderLeft: `4px solid ${stat.color}` }}>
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

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '24px' }}>
        <section>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h3 style={{ fontSize: '1.25rem' }}>Recent Activity</h3>
            <Link href="/field-service-report" style={{ color: 'var(--primary)', fontSize: '0.875rem', fontWeight: 600, display: 'flex', alignItems: 'center' }}>
              View All <ChevronRight size={16} />
            </Link>
          </div>
          
          <div className="glass card" style={{ padding: 0, overflowX: 'auto' }}>
            {monthReports.length > 0 ? (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)', backgroundColor: 'var(--secondary)' }}>
                    <th style={{ padding: '16px 24px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>Date</th>
                    <th style={{ padding: '16px 24px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>Hours</th>
                    <th style={{ padding: '16px 24px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>RV</th>
                    <th style={{ padding: '16px 24px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>BS</th>
                    <th style={{ padding: '16px 24px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>Pubs</th>
                  </tr>
                </thead>
                <tbody>
                  {monthReports.slice(0, 5).map((report) => (
                    <tr key={report.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '16px 24px', fontWeight: 500 }}>{new Date(report.date).toLocaleDateString()}</td>
                      <td style={{ padding: '16px 24px' }}>{user?.role === 'baptised' ? '-' : report.hours}</td>
                      <td style={{ padding: '16px 24px' }}>{report.returnVisits}</td>
                      <td style={{ padding: '16px 24px' }}>{report.bibleStudies}</td>
                      <td style={{ padding: '16px 24px' }}>{report.publications}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div style={{ padding: '60px', textAlign: 'center' }}>
                <p style={{ color: 'var(--text-muted)' }}>No reports recorded yet for this month.</p>
                <Link href="/new-report" className="btn btn-primary" style={{ marginTop: '20px' }}>
                  Add Your First Entry
                </Link>
              </div>
            )}
          </div>
        </section>

        <section>
          <h3 style={{ fontSize: '1.25rem', marginBottom: '20px' }}>Status</h3>
          <div className="gradient-bg card" style={{ position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'relative', zIndex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                {isSent ? <CheckCircle2 size={20} /> : <Clock size={20} />}
                <span style={{ fontWeight: 600 }}>Month Status</span>
              </div>
              <p style={{ fontSize: '1.125rem', marginBottom: '24px' }}>
                {isSent ? 'Report Finalized & Sent' : 'Currently in Draft Mode'}
              </p>
              <Link href="/analysis" className="btn" style={{ backgroundColor: 'white', color: 'var(--primary)', width: '100%' }}>
                View Summary
              </Link>
            </div>
          </div>

          {!hasEntryToday && !isSent && (
            <div className="glass card" style={{ marginTop: '24px', border: '1px dashed var(--primary)' }}>
              <h4 style={{ fontSize: '1rem', marginBottom: '8px' }}>Today's Entry</h4>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '16px' }}>You haven't recorded your service for today yet.</p>
              <Link href="/new-report" className="btn btn-primary" style={{ width: '100%', gap: '8px' }}>
                <Plus size={18} /> Record Today
              </Link>
            </div>
          )}

          {hasEntryToday && (
            <div className="glass card" style={{ marginTop: '24px', backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }}>
              <h4 style={{ fontSize: '1rem', marginBottom: '8px', color: '#166534' }}>Already Recorded</h4>
              <p style={{ fontSize: '0.875rem', color: '#15803d', marginBottom: '16px' }}>Today's service has been logged. You can view or edit it in History.</p>
              <Link href="/field-service-report" className="btn btn-outline" style={{ width: '100%', borderColor: '#166534', color: '#166534' }}>
                View History
              </Link>
            </div>
          )}
        </section>
      </div>
    </LayoutWrapper>
  );
}
