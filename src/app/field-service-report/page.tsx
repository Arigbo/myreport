'use client';

import React, { useState, useMemo } from 'react';
import LayoutWrapper from '@/components/LayoutWrapper';
import { useApp } from '@/context/AppContext';
import Link from 'next/link';
import { Trash2, Calendar, FileText, Filter, ChevronLeft, ChevronRight, Edit2, CalendarDays } from 'lucide-react';
import MonthPicker from '@/components/MonthPicker';

export default function FieldServiceReport() {
  const { reports, deleteReport, user, isMonthLocked } = useApp();
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const months = Array.from(new Set(reports.map(r => r.date.slice(0, 7)))).sort().reverse();
  
  const filteredReports = reports
    .filter(r => r.date.startsWith(selectedMonth))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const handlePrevMonth = () => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const prev = new Date(year, month - 2, 1);
    setSelectedMonth(prev.toISOString().slice(0, 7));
  };

  const handleNextMonth = () => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const next = new Date(year, month, 1);
    setSelectedMonth(next.toISOString().slice(0, 7));
  };

  // Generate a list of months for the dropdown (Current month + 2 years back)
  const monthOptions = useMemo(() => {
    const opts = [];
    const now = new Date();
    for (let i = 0; i < 24; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      opts.push(d.toISOString().slice(0, 7));
    }
    return opts;
  }, []);

  return (
    <LayoutWrapper>
      <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
        <header style={{ marginBottom: '40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: '1.75rem' }}>Field Service Report</h2>
            <p style={{ color: 'var(--text-muted)' }}>Daily record of your activity in the ministry.</p>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', backgroundColor: 'white', padding: '6px', borderRadius: '12px', border: '1px solid var(--border)' }}>
              <button onClick={handlePrevMonth} style={{ background: 'none', padding: '8px', cursor: 'pointer', borderRadius: '8px' }} className="hover-bg"><ChevronLeft size={18} /></button>
              
              <button 
                onClick={() => setIsPickerOpen(true)}
                style={{ 
                  border: 'none', 
                  fontWeight: 600, 
                  fontSize: '0.9375rem', 
                  cursor: 'pointer', 
                  padding: '8px 16px',
                  backgroundColor: 'var(--secondary)',
                  color: 'var(--primary)',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <CalendarDays size={16} />
                {new Date(selectedMonth + '-01').toLocaleString('default', { month: 'long', year: 'numeric' })}
              </button>

              <button onClick={handleNextMonth} style={{ background: 'none', padding: '8px', cursor: 'pointer', borderRadius: '8px' }} className="hover-bg"><ChevronRight size={18} /></button>
            </div>
          </div>
        </header>

        {isPickerOpen && (
          <MonthPicker 
            currentMonth={selectedMonth} 
            onChange={setSelectedMonth} 
            onClose={() => setIsPickerOpen(false)} 
          />
        )}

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
                      <span style={{ 
                        padding: '4px 8px', 
                        borderRadius: '6px', 
                        fontSize: '0.75rem', 
                        fontWeight: 600,
                        backgroundColor: report.attendance ? '#dcfce7' : '#fee2e2',
                        color: report.attendance ? '#166534' : '#991b1b'
                      }}>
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
                          <Link 
                            href={`/new-report?edit=${report.id}`}
                            style={{ color: 'var(--primary)', background: 'none', padding: '4px' }}
                            title="Edit Report"
                          >
                            <Edit2 size={18} />
                          </Link>
                          <button 
                            onClick={() => setDeleteConfirmId(report.id)}
                            style={{ color: '#ef4444', background: 'none', padding: '4px' }}
                            title="Delete Report"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Locked</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div style={{ padding: '80px', textAlign: 'center' }}>
              <FileText size={48} color="var(--border)" style={{ marginBottom: '16px' }} />
              <p style={{ color: 'var(--text-muted)' }}>No reports found for this month.</p>
            </div>
          )}
        </div>

        {deleteConfirmId && (
          <div className="animate-fade" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
            <div className="glass card" style={{ maxWidth: '400px', width: '90%', padding: '32px', textAlign: 'center' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', backgroundColor: '#fee2e2', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
                <Trash2 size={32} />
              </div>
              <h3 style={{ marginBottom: '12px' }}>Delete Report?</h3>
              <p style={{ color: 'var(--text-muted)', marginBottom: '32px' }}>Are you sure you want to delete this report? This action cannot be undone.</p>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button onClick={() => setDeleteConfirmId(null)} className="btn btn-outline" style={{ flex: 1 }}>Cancel</button>
                <button 
                  onClick={() => {
                    deleteReport(deleteConfirmId);
                    setDeleteConfirmId(null);
                  }} 
                  className="btn btn-primary" 
                  style={{ flex: 1, backgroundColor: '#ef4444', borderColor: '#ef4444' }}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </LayoutWrapper>
  );
}
