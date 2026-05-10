'use client';

import React, { useState, useEffect, useMemo } from 'react';
import LayoutWrapper from '@/components/LayoutWrapper';
import { useApp } from '@/context/AppContext';
import { Download, CheckCircle2, Clock, BarChart3, TrendingUp, Calendar, PieChart } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { db } from '@/lib/firebase';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  LineChart, Line, AreaChart, Area, Legend 
} from 'recharts';
import MonthPicker from '@/components/MonthPicker';

interface SentReport {
  id: string;
  month: string;
  totals: any;
  sentAt: any;
  overseerEmail: string;
}

export default function AnalysisPage() {
  const { user, fbUser, reports } = useApp();
  const [sentReports, setSentReports] = useState<SentReport[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  useEffect(() => {
    if (fbUser) {
      const q = query(
        collection(db, 'sent_reports'),
        where('userId', '==', fbUser.uid),
        orderBy('month', 'desc')
      );
      const unsubscribe = onSnapshot(q, (snapshot) => {
        setSentReports(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SentReport)));
      });
      return () => unsubscribe();
    }
  }, [fbUser]);

  // Prepare data for the Trends Chart (Last 6 months)
  const trendsData = useMemo(() => {
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      months.push(d.toISOString().slice(0, 7));
    }

    return months.map(m => {
      const mReports = reports.filter(r => r.date.startsWith(m));
      const totals = mReports.reduce((acc, curr) => ({
        hours: acc.hours + curr.hours,
        studies: Math.max(acc.studies, curr.bibleStudies),
        rvs: acc.rvs + curr.returnVisits
      }), { hours: 0, studies: 0, rvs: 0 });

      return {
        name: new Date(m + '-01').toLocaleString('default', { month: 'short' }),
        hours: totals.hours,
        studies: totals.studies,
        rvs: totals.rvs,
        month: m
      };
    });
  }, [reports]);

  // Prepare data for Daily Activity Bar Chart (Selected Month)
  const dailyData = useMemo(() => {
    const mReports = reports.filter(r => r.date.startsWith(selectedMonth));
    return mReports
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .map(r => ({
        day: r.date.slice(-2),
        hours: r.hours,
        rvs: r.returnVisits,
        pubs: r.publications
      }));
  }, [reports, selectedMonth]);

  const currentMonth = new Date().toISOString().slice(0, 7);
  const monthReports = reports.filter(r => r.date.startsWith(selectedMonth));
  const isSent = sentReports.some(r => r.month === selectedMonth);
  const sentData = sentReports.find(r => r.month === selectedMonth);

  const totals = isSent ? sentData?.totals : monthReports.reduce((acc, curr) => ({
    hours: acc.hours + curr.hours,
    returnVisits: acc.returnVisits + curr.returnVisits,
    bibleStudies: Math.max(acc.bibleStudies, curr.bibleStudies),
    publications: acc.publications + curr.publications,
    attendance: acc.attendance || curr.attendance
  }), { hours: 0, returnVisits: 0, bibleStudies: 0, publications: 0, attendance: false });

  const exportPDF = () => {
    const doc = new jsPDF();
    const monthName = new Date(selectedMonth + '-01').toLocaleString('default', { month: 'long', year: 'numeric' });
    
    doc.setFontSize(22);
    doc.setTextColor(124, 58, 237);
    doc.text('Ministry Analysis Report', 14, 22);
    
    doc.setFontSize(12);
    doc.setTextColor(107, 114, 128);
    doc.text(`Publisher: ${user?.name || 'Not set'}`, 14, 32);
    doc.text(`Reporting Period: ${monthName}`, 14, 38);
    doc.text(`Status: ${isSent ? 'Finalized' : 'Active Draft'}`, 14, 44);

    autoTable(doc, {
      startY: 55,
      head: [['Category', 'Value']],
      body: [
        ['Hours', user?.role === 'baptised' ? '-' : totals.hours],
        ['Return Visits', totals.returnVisits],
        ['Bible Studies', totals.bibleStudies],
        ['Publications', user?.role === 'baptised' ? '-' : totals.publications],
        ['Attendance', totals.attendance ? 'Yes' : 'No']
      ],
      theme: 'grid',
      headStyles: { fillColor: [124, 58, 237], textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 10, cellPadding: 6 }
    });

    doc.save(`analysis-${selectedMonth}.pdf`);
  };

  return (
    <LayoutWrapper>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        <header style={{ marginBottom: '40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: '2rem', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <BarChart3 size={32} color="var(--primary)" /> Ministry Analysis
            </h2>
            <p style={{ color: 'var(--text-muted)' }}>Visual insights and detailed summaries of your field service.</p>
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button 
              onClick={() => setIsPickerOpen(true)}
              style={{ 
                padding: '10px 24px', 
                borderRadius: '12px', 
                border: '1px solid var(--border)', 
                fontWeight: 600,
                backgroundColor: 'white',
                color: 'var(--primary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <Calendar size={18} />
              {new Date(selectedMonth + '-01').toLocaleString('default', { month: 'long', year: 'numeric' })}
            </button>
            <button onClick={exportPDF} className="btn btn-primary" style={{ gap: '8px' }}>
              <Download size={18} /> Export PDF
            </button>
          </div>
        </header>

        {isPickerOpen && (
          <MonthPicker 
            currentMonth={selectedMonth} 
            onChange={setSelectedMonth} 
            onClose={() => setIsPickerOpen(false)} 
          />
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px', marginBottom: '40px' }}>
          <div className="glass card" style={{ padding: '24px' }}>
            <h4 style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '8px', textTransform: 'uppercase' }}>Current Month Totals</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Hours</p>
                <p style={{ fontSize: '1.5rem', fontWeight: 700 }}>{user?.role === 'baptised' ? '-' : totals.hours}</p>
              </div>
              <div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Studies</p>
                <p style={{ fontSize: '1.5rem', fontWeight: 700 }}>{totals.bibleStudies}</p>
              </div>
              <div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>RVs</p>
                <p style={{ fontSize: '1.5rem', fontWeight: 700 }}>{totals.returnVisits}</p>
              </div>
              <div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Pubs</p>
                <p style={{ fontSize: '1.5rem', fontWeight: 700 }}>{user?.role === 'baptised' ? '-' : totals.publications}</p>
              </div>
            </div>
          </div>

          <div className="glass card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
              <div style={{ padding: '8px', borderRadius: '8px', backgroundColor: isSent ? '#dcfce7' : 'var(--secondary)', color: isSent ? '#166534' : 'var(--primary)' }}>
                {isSent ? <CheckCircle2 size={24} /> : <Calendar size={24} />}
              </div>
              <div>
                <p style={{ fontWeight: 600, fontSize: '1.125rem' }}>{isSent ? 'Finalized' : 'In Progress'}</p>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                  {isSent ? `Sent to ${sentData?.overseerEmail}` : 'Awaiting month-end auto-send'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '32px', marginBottom: '40px' }}>
          <div className="glass card" style={{ padding: '32px' }}>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <TrendingUp size={20} color="var(--primary)" /> 6-Month Trends
            </h3>
            <div style={{ height: '300px', width: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendsData}>
                  <defs>
                    <linearGradient id="colorHours" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9ca3af' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9ca3af' }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                  />
                  <Legend verticalAlign="top" align="right" iconType="circle" />
                  <Area type="monotone" dataKey="hours" stroke="#8b5cf6" strokeWidth={3} fillOpacity={1} fill="url(#colorHours)" />
                  <Area type="monotone" dataKey="rvs" stroke="#a78bfa" strokeWidth={3} fillOpacity={0} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass card" style={{ padding: '32px' }}>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <PieChart size={20} color="var(--primary)" /> Daily Activity
            </h3>
            <div style={{ height: '300px', width: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#9ca3af' }} />
                  <Tooltip 
                    cursor={{ fill: 'var(--secondary)' }}
                    contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                  />
                  <Bar dataKey="hours" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="card" style={{ backgroundColor: 'var(--secondary)', border: '1px dashed var(--primary)', textAlign: 'center', padding: '40px' }}>
          <p style={{ fontWeight: 600, fontSize: '1.125rem', marginBottom: '8px' }}>Need a deeper dive?</p>
          <p style={{ color: 'var(--text-muted)', marginBottom: '24px' }}>Download your full history as CSV for spreadsheet analysis.</p>
          <button className="btn btn-outline" style={{ margin: '0 auto' }}>
            Download CSV History
          </button>
        </div>
      </div>
    </LayoutWrapper>
  );
}
