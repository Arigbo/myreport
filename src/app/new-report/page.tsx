'use client';

import React, { useState, useEffect } from 'react';
import LayoutWrapper from '@/components/LayoutWrapper';
import { useApp } from '@/context/AppContext';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Calendar, Clock, Users, BookOpen, FileText,
  CheckCircle2, AlertCircle, PlusCircle, Check, ArrowRight, Lock, CalendarDays
} from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';

function NewReportContent() {
  const { user, reports, addReport, updateReport, bibleStudents, addBibleStudent, sentMonths } = useApp();
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('edit');

  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = todayStr.slice(0, 7);

  const [formData, setFormData] = useState<{
    date: string;
    attendance: boolean;
    attendanceCount: number | '';
    hours: number | '';
    returnVisits: number | '';
    bibleStudies: number | '';
    publications: number | '';
  }>({
    date: todayStr,
    attendance: false,
    attendanceCount: '',
    hours: '',
    returnVisits: '',
    bibleStudies: '',
    publications: '',
  });

  const [isSubmitted, setIsSubmitted] = useState(false);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAddingStudent, setIsAddingStudent] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');

  // Derived state
  const selectedMonth = formData.date.slice(0, 7);
  const isPastMonth = selectedMonth < currentMonthStr;
  const isMonthAlreadySent = sentMonths.includes(selectedMonth);
  const hasAnyReportForMonth = reports.some(r => r.date.startsWith(selectedMonth));
  // For past month: block if already sent OR if they already have daily logs (must use existing daily logs)
  const pastMonthHasDailyLogs = isPastMonth && hasAnyReportForMonth;

  // Load edit data
  useEffect(() => {
    if (editId) {
      const existing = reports.find(r => r.id === editId);
      if (existing) {
        setFormData({
          date: existing.date,
          attendance: existing.attendance,
          attendanceCount: existing.attendanceCount || '',
          hours: existing.hours || '',
          returnVisits: existing.returnVisits || '',
          bibleStudies: existing.bibleStudies || '',
          publications: existing.publications || '',
        });
      }
    }
  }, [editId, reports]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : (value === '' ? '' : (name === 'date' ? value : Number(value)))
    }));
  };

  const handleAddStudent = async () => {
    if (newStudentName.trim()) {
      try {
        await addBibleStudent({ name: newStudentName.trim(), meetingDays: ['Custom'], phoneNumber: '', isWhatsApp: false });
        setNewStudentName('');
        setIsAddingStudent(false);
      } catch (err: any) {
        setError('Failed to add student: ' + err.message);
      }
    }
  };

  const toggleStudent = (id: string) => {
    setSelectedStudents(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);
  };

  useEffect(() => {
    setFormData(prev => ({ ...prev, bibleStudies: selectedStudents.length || '' }));
  }, [selectedStudents]);

  // --- PAST MONTH: Navigate to preview page for confirmation before sending ---
  const handleGoToPreview = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({
      month: selectedMonth,
      attendanceCount: String(Number(formData.attendanceCount) || 0),
      hours: String(Number(formData.hours) || 0),
      rvs: String(Number(formData.returnVisits) || 0),
      studies: String(Number(formData.bibleStudies) || 0),
      pubs: String(Number(formData.publications) || 0),
    });
    router.push(`/new-report/preview?${params.toString()}`);
  };

  // --- CURRENT MONTH: Save daily log ---
  const handleSubmitDaily = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    const submissionData = {
      ...formData,
      hours: Number(formData.hours) || 0,
      returnVisits: Number(formData.returnVisits) || 0,
      bibleStudies: Number(formData.bibleStudies) || 0,
      publications: Number(formData.publications) || 0,
      attendanceCount: formData.attendance ? 1 : 0,
      studentStudyCounts: selectedStudents.length > 0
        ? Object.fromEntries(selectedStudents.map(id => [id, 1]))
        : {},
    };

    try {
      if (editId) {
        await updateReport(editId, submissionData);
      } else {
        await addReport(submissionData);
      }
      setIsSubmitted(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isPioneer = user?.role !== 'baptised';
  const hasTodayReport = !editId && reports.some(r => r.date === todayStr);

  // ── Blocked: month already sent ────────────────────────────────────────────
  if (isMonthAlreadySent && !editId) {
    return (
      <LayoutWrapper>
        <div style={{ maxWidth: '600px', margin: '0 auto' }}>
          <div className="glass card" style={{ padding: '60px', textAlign: 'center' }}>
            <div style={{ width: '80px', height: '80px', borderRadius: '50%', backgroundColor: '#fef3c7', color: '#b45309', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
              <Lock size={40} />
            </div>
            <h3 style={{ marginBottom: '12px', fontSize: '1.5rem' }}>Month Already Sent</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '32px', lineHeight: '1.6' }}>
              The report for <strong>{new Date(selectedMonth + '-01').toLocaleString('default', { month: 'long', year: 'numeric' })}</strong> has already been finalized and sent to your overseer. It cannot be modified. If you need to make corrections, please contact your overseer personally.
            </p>
            <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button onClick={() => setFormData(prev => ({ ...prev, date: todayStr }))} className="btn btn-outline">
                Go to Current Month
              </button>
              <Link href="/field-service-report" className="btn btn-primary">View All Reports</Link>
            </div>
          </div>
        </div>
      </LayoutWrapper>
    );
  }

  // ── Blocked: today's report already exists ─────────────────────────────────
  if (hasTodayReport && !isPastMonth) {
    return (
      <LayoutWrapper>
        <div style={{ maxWidth: '600px', margin: '0 auto' }}>
          <div className="glass card" style={{ padding: '60px', textAlign: 'center' }}>
            <div style={{ width: '80px', height: '80px', borderRadius: '50%', backgroundColor: 'var(--secondary)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
              <CheckCircle2 size={40} />
            </div>
            <h3 style={{ marginBottom: '16px', fontSize: '1.5rem' }}>Report Already Created!</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '32px' }}>
              You have already submitted a report for today. Visit the Field Service Report page to edit it.
            </p>
            <Link href="/field-service-report" className="btn btn-primary">Go to Reports</Link>
          </div>
        </div>
      </LayoutWrapper>
    );
  }

  // ── Success screen ─────────────────────────────────────────────────────────
  if (isSubmitted) {
    return (
      <LayoutWrapper>
        <div style={{ maxWidth: '600px', margin: '0 auto' }}>
          <div className="glass card animate-fade" style={{ padding: '60px', textAlign: 'center' }}>
            <div style={{ width: '80px', height: '80px', borderRadius: '50%', backgroundColor: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
              <CheckCircle2 size={40} />
            </div>
            <h3 style={{ marginBottom: '16px', fontSize: '1.5rem', color: '#065f46' }}>Daily Log Saved!</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '32px', lineHeight: '1.6', maxWidth: '400px', margin: '0 auto 32px' }}>
              Your activity for <strong>{formData.date}</strong> has been saved. At the end of the month, your report will be automatically compiled and sent to your overseer.
            </p>
            <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
              <button onClick={() => {
                setIsSubmitted(false);
                setFormData({ date: todayStr, attendance: false, attendanceCount: '', hours: '', returnVisits: '', bibleStudies: '', publications: '' });
                setSelectedStudents([]);
              }} className="btn btn-outline">Add Another</button>
              <Link href="/field-service-report" className="btn btn-primary">View All Reports</Link>
            </div>
          </div>
        </div>
      </LayoutWrapper>
    );
  }

  // ── PAST MONTH: Monthly Summary form ──────────────────────────────────────
  if (isPastMonth && !editId) {
    return (
      <LayoutWrapper>
        <div style={{ maxWidth: '700px', margin: '0 auto' }}>
          <header style={{ marginBottom: '32px' }}>
            <h2 style={{ fontSize: '2rem' }}>Past Month Report</h2>
            <p style={{ color: 'var(--text-muted)' }}>Enter your monthly totals for a past month.</p>
          </header>

          {/* Month already has daily logs — block */}
          {pastMonthHasDailyLogs ? (
            <div className="glass card" style={{ padding: '40px', textAlign: 'center' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', backgroundColor: '#fef3c7', color: '#b45309', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
                <Lock size={30} />
              </div>
              <h3 style={{ marginBottom: '12px' }}>Daily Logs Already Exist</h3>
              <p style={{ color: 'var(--text-muted)', lineHeight: '1.6', marginBottom: '24px' }}>
                You already have daily entries for <strong>{new Date(selectedMonth + '-01').toLocaleString('default', { month: 'long', year: 'numeric' })}</strong>. The system will automatically compile and send your report at month end. You can still add more daily entries for this month on this page.
              </p>
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
                <Link href="/field-service-report" className="btn btn-outline">View Reports</Link>
                <button onClick={() => setFormData(prev => ({ ...prev, date: todayStr }))} className="btn btn-primary">Switch to Today</button>
              </div>
              {/* Still show the date picker so they can change month */}
              <div style={{ marginTop: '32px', padding: '20px', backgroundColor: 'var(--secondary)', borderRadius: '12px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.875rem', fontWeight: 600 }}>Select a Different Month</label>
                <input
                  type="date"
                  name="date"
                  value={formData.date}
                  max={todayStr}
                  onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                  style={{ width: '100%' }}
                />
              </div>
            </div>
          ) : (
            /* No daily logs for this past month: show Monthly Summary form */
            <form onSubmit={handleGoToPreview} className="glass card animate-fade" style={{ padding: '40px' }}>
              <div style={{ backgroundColor: '#f0fdf4', padding: '16px', borderRadius: '12px', border: '1px solid #bbf7d0', marginBottom: '32px', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                <AlertCircle size={18} color="#15803d" style={{ flexShrink: 0, marginTop: '2px' }} />
                <p style={{ fontSize: '0.875rem', color: '#166534', margin: 0, lineHeight: '1.5' }}>
                  <strong>Monthly Summary Mode:</strong> Since you have no daily logs for this month, enter your totals here. After reviewing a preview, the report will be sent directly to your overseer. <strong>You will not be able to edit or add to this report once sent.</strong>
                </p>
              </div>

              {/* Date picker */}
              <div className="form-group" style={{ marginBottom: '32px' }}>
                <label><Calendar size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Month (any date in that month)</label>
                <input
                  type="date"
                  name="date"
                  value={formData.date}
                  max={todayStr}
                  onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                  required
                />
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                  Selected month: <strong>{new Date(selectedMonth + '-01').toLocaleString('default', { month: 'long', year: 'numeric' })}</strong>
                </p>
              </div>

              {/* Stats grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '24px', marginBottom: '32px' }}>
                <div className="form-group">
                  <label><CalendarDays size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Days in Ministry</label>
                  <input type="number" name="attendanceCount" value={formData.attendanceCount || ''} onChange={(e) => setFormData(prev => ({ ...prev, attendanceCount: Number(e.target.value) }))} min="0" placeholder="0" />
                </div>
                {isPioneer && (
                  <div className="form-group">
                    <label><Clock size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Total Hours</label>
                    <input type="number" name="hours" value={formData.hours} onChange={handleChange} min="0" step="0.5" placeholder="0" />
                  </div>
                )}
                <div className="form-group">
                  <label><Users size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Return Visits</label>
                  <input type="number" name="returnVisits" value={formData.returnVisits} onChange={handleChange} min="0" placeholder="0" />
                </div>
                <div className="form-group">
                  <label><BookOpen size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Bible Studies</label>
                  <input type="number" name="bibleStudies" value={formData.bibleStudies} onChange={handleChange} min="0" placeholder="0" />
                </div>
                {isPioneer && (
                  <div className="form-group">
                    <label><FileText size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Publications</label>
                    <input type="number" name="publications" value={formData.publications} onChange={handleChange} min="0" placeholder="0" />
                  </div>
                )}
              </div>

              {error && (
                <div style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '12px 16px', borderRadius: '10px', marginBottom: '20px', fontSize: '0.875rem', display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <AlertCircle size={16} /> {error}
                </div>
              )}

              <div style={{ display: 'flex', gap: '16px', justifyContent: 'flex-end' }}>
                <Link href="/field-service-report" className="btn btn-outline">Cancel</Link>
                <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  Preview & Send <ArrowRight size={16} />
                </button>
              </div>
            </form>
          )}
        </div>
      </LayoutWrapper>
    );
  }

  // ── CURRENT MONTH: Daily log form ──────────────────────────────────────────
  return (
    <LayoutWrapper>
      <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        <header style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '2rem' }}>{editId ? 'Edit Report' : 'New Daily Entry'}</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            {editId ? 'Update your activity for this day.' : 'Record your ministry activity for today.'}
          </p>
        </header>

        {error && (
          <div className="animate-fade" style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '16px', borderRadius: '12px', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '12px' }}>
            <AlertCircle size={20} />
            <p style={{ fontSize: '0.875rem', fontWeight: 600, margin: 0 }}>{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmitDaily} className="glass card animate-fade" style={{ padding: '40px' }}>
          {/* Date */}
          <div className="form-group" style={{ marginBottom: '40px' }}>
            <label>Date of Service</label>
            <div style={{ position: 'relative' }}>
              <Calendar size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="date"
                name="date"
                value={formData.date}
                max={todayStr}
                onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                style={{ paddingLeft: '48px' }}
                required
                disabled={!!editId}
              />
            </div>
            {editId && <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '8px' }}>Date cannot be changed while editing.</p>}

            {/* Info banner */}
            <div style={{ marginTop: '12px', padding: '12px 16px', backgroundColor: '#e0f2fe', borderRadius: '10px', border: '1px solid #bae6fd', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <AlertCircle size={16} color="#0369a1" style={{ flexShrink: 0, marginTop: '2px' }} />
              <p style={{ fontSize: '0.8125rem', color: '#0369a1', margin: 0, lineHeight: '1.5' }}>
                This is a <strong>daily log</strong>. Your monthly report will be automatically compiled and sent to your overseer at the end of the month. To submit a past month's report, select a date in that month.
              </p>
            </div>
          </div>

          {/* Attendance toggle */}
          <div className="form-group" style={{ marginBottom: '40px', backgroundColor: 'var(--secondary)', padding: '20px', borderRadius: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ padding: '10px', borderRadius: '10px', backgroundColor: 'white', color: 'var(--primary)' }}>
                  <CheckCircle2 size={24} />
                </div>
                <div>
                  <h4 style={{ fontWeight: 600 }}>Attendance Recorded</h4>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Did you share in the ministry today?</p>
                </div>
              </div>
              <label className="switch">
                <input type="checkbox" name="attendance" checked={formData.attendance} onChange={handleChange} />
                <span className="slider round"></span>
              </label>
            </div>
          </div>

          {/* Stats */}
          <fieldset style={{ border: 'none', padding: 0, margin: 0 }} disabled={!formData.attendance}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '24px', marginBottom: '40px', opacity: formData.attendance ? 1 : 0.5 }}>
              {isPioneer && (
                <div className="form-group">
                  <label><Clock size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Hours</label>
                  <input type="number" name="hours" value={formData.hours} onChange={handleChange} min="0" step="0.5" placeholder={!formData.attendance ? 'Record attendance first' : '0'} />
                </div>
              )}
              <div className="form-group">
                <label><Users size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Return Visits</label>
                <input type="number" name="returnVisits" value={formData.returnVisits} onChange={handleChange} min="0" placeholder={!formData.attendance ? 'Record attendance first' : '0'} />
              </div>
              {isPioneer && (
                <div className="form-group">
                  <label><FileText size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} />Publications</label>
                  <input type="number" name="publications" value={formData.publications} onChange={handleChange} min="0" placeholder={!formData.attendance ? 'Record attendance first' : '0'} />
                </div>
              )}
            </div>

            {/* Bible students */}
            <section style={{ marginBottom: '40px', opacity: formData.attendance ? 1 : 0.5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '1.125rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <BookOpen size={18} color="var(--primary)" /> Bible Studies Met ({selectedStudents.length})
                </h3>
                {formData.attendance && (
                  <button type="button" onClick={() => setIsAddingStudent(true)} style={{ fontSize: '0.8125rem', color: 'var(--primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', background: 'none' }}>
                    <PlusCircle size={14} /> Quick Add
                  </button>
                )}
              </div>
              <div style={{ pointerEvents: formData.attendance ? 'auto' : 'none', display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                {bibleStudents.length > 0 ? bibleStudents.map(student => {
                  const isSelected = selectedStudents.includes(student.id);
                  return (
                    <button key={student.id} type="button" onClick={() => toggleStudent(student.id)} style={{ padding: '8px 16px', borderRadius: '20px', border: '1px solid', borderColor: isSelected ? 'var(--primary)' : 'var(--border)', backgroundColor: isSelected ? 'var(--primary)' : 'white', color: isSelected ? 'white' : 'var(--text)', fontSize: '0.875rem', fontWeight: isSelected ? 600 : 400, transition: 'all 0.2s ease', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {student.name}{isSelected && <Check size={14} />}
                    </button>
                  );
                }) : (
                  <div style={{ width: '100%', padding: '20px', border: '1px dashed var(--border)', borderRadius: '12px', textAlign: 'center' }}>
                    <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>No students in your list yet.</p>
                  </div>
                )}
              </div>
              {!formData.attendance && <p style={{ fontSize: '0.75rem', color: '#991b1b', marginTop: '12px', fontWeight: 600 }}>⚠️ Please record attendance to select students.</p>}
            </section>
          </fieldset>

          <div style={{ display: 'flex', gap: '16px', justifyContent: 'flex-end' }}>
            <Link href="/field-service-report" className="btn btn-outline">Cancel</Link>
            <button type="submit" disabled={isSubmitting} className="btn btn-primary" style={{ padding: '12px 40px' }}>
              {isSubmitting ? 'Saving...' : (editId ? 'Update Report' : 'Save Daily Log')}
            </button>
          </div>
        </form>

        {/* Quick-add student modal */}
        {isAddingStudent && (
          <div className="animate-fade" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
            <div className="glass card" style={{ maxWidth: '400px', width: '90%', padding: '32px' }}>
              <h3 style={{ marginBottom: '20px' }}>Quick Add Student</h3>
              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label>Full Name</label>
                <input type="text" value={newStudentName} onChange={(e) => setNewStudentName(e.target.value)} placeholder="Enter name" autoFocus />
              </div>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button type="button" onClick={() => setIsAddingStudent(false)} className="btn btn-outline" style={{ flex: 1 }}>Cancel</button>
                <button type="button" onClick={handleAddStudent} className="btn btn-primary" style={{ flex: 1 }}>Add</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </LayoutWrapper>
  );
}

export default function NewReport() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <NewReportContent />
    </Suspense>
  );
}
