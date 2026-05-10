'use client';

import React, { useState, useEffect } from 'react';
import LayoutWrapper from '@/components/LayoutWrapper';
import { useApp } from '@/context/AppContext';
import { useRouter, useSearchParams } from 'next/navigation';
import { 
  Calendar, Clock, Users, BookOpen, FileText, 
  CheckCircle2, AlertCircle, PlusCircle, Check, UserPlus 
} from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';

function NewReportContent() {
  const { user, reports, addReport, updateReport, bibleStudents, addBibleStudent } = useApp();
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('edit');

  const [formData, setFormData] = useState<{
    date: string;
    attendance: boolean;
    hours: number | '';
    returnVisits: number | '';
    bibleStudies: number | '';
    publications: number | '';
  }>({
    date: new Date().toISOString().slice(0, 10),
    attendance: false,
    hours: '',
    returnVisits: '',
    bibleStudies: '',
    publications: '',
  });

  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAddingStudent, setIsAddingStudent] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');

  // Load data if in edit mode
  useEffect(() => {
    if (editId) {
      const existing = reports.find(r => r.id === editId);
      if (existing) {
        setFormData({
          date: existing.date,
          attendance: existing.attendance,
          hours: existing.hours || '',
          returnVisits: existing.returnVisits || '',
          bibleStudies: existing.bibleStudies || '',
          publications: existing.publications || '',
        });
        // We don't store student IDs in the report record yet, 
        // but we can infer the count. In a real app, you'd store the IDs.
        // For now, let's just keep the count and allow re-selection.
      }
    }
  }, [editId, reports]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : (value === '' ? '' : Number(value))
    }));
  };

  const handleAddStudent = async () => {
    if (newStudentName.trim()) {
      try {
        await addBibleStudent({
          name: newStudentName.trim(),
          meetingDays: ['Custom'],
          phoneNumber: '',
          isWhatsApp: false
        });
        setNewStudentName('');
        setIsAddingStudent(false);
      } catch (err: any) {
        setError('Failed to add student: ' + err.message);
      }
    }
  };

  const toggleStudent = (id: string) => {
    setSelectedStudents(prev => 
      prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
    );
  };

  useEffect(() => {
    setFormData(prev => ({ ...prev, bibleStudies: selectedStudents.length || '' }));
  }, [selectedStudents]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    const submissionData = {
      ...formData,
      hours: Number(formData.hours) || 0,
      returnVisits: Number(formData.returnVisits) || 0,
      bibleStudies: Number(formData.bibleStudies) || 0,
      publications: Number(formData.publications) || 0,
    };

    try {
      if (editId) {
        await updateReport(editId, submissionData);
      } else {
        await addReport(submissionData);
      }
      router.push('/field-service-report');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isPioneer = user?.role !== 'baptised';
  const todayStr = new Date().toISOString().slice(0, 10);
  const hasTodayReport = !editId && reports.some(r => r.date === todayStr);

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
            <p style={{ fontSize: '0.875rem', fontWeight: 600 }}>{error}</p>
          </div>
        )}

        {hasTodayReport ? (
          <div className="glass card" style={{ padding: '60px', textAlign: 'center' }}>
            <div style={{ width: '80px', height: '80px', borderRadius: '50%', backgroundColor: 'var(--secondary)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
              <CheckCircle2 size={40} />
            </div>
            <h3 style={{ marginBottom: '16px', fontSize: '1.5rem' }}>Report Already Created!</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '32px', maxWidth: '400px', margin: '0 auto 32px' }}>
              You have already submitted a report for today. If you need to make changes, please visit the Field Service Report page to edit or delete it.
            </p>
            <Link href="/field-service-report" className="btn btn-primary">Go to Reports</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="glass card" style={{ padding: '40px' }}>
          <div className="form-group" style={{ marginBottom: '40px' }}>
            <label>Date of Service</label>
            <div style={{ position: 'relative' }}>
              <Calendar size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input 
                type="date" 
                name="date" 
                value={formData.date} 
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                style={{ paddingLeft: '48px' }}
                required
                disabled={!!editId}
              />
            </div>
            {editId && <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '8px' }}>Date cannot be changed while editing.</p>}
          </div>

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
                <input 
                  type="checkbox" 
                  name="attendance" 
                  checked={formData.attendance} 
                  onChange={handleChange} 
                />
                <span className="slider round"></span>
              </label>
            </div>
          </div>

          <fieldset style={{ border: 'none', padding: 0, margin: 0 }} disabled={!formData.attendance}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '24px', marginBottom: '40px', opacity: formData.attendance ? 1 : 0.5 }}>
              {isPioneer && (
                <div className="form-group">
                  <label><Clock size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} /> Hours</label>
                  <input 
                    type="number" 
                    name="hours" 
                    value={formData.hours} 
                    onChange={handleChange} 
                    min="0"
                    step="0.5"
                    placeholder={!formData.attendance ? "Record attendance first" : "0"}
                  />
                </div>
              )}
              
              <div className="form-group">
                <label><Users size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} /> Return Visits</label>
                <input 
                  type="number" 
                  name="returnVisits" 
                  value={formData.returnVisits} 
                  onChange={handleChange} 
                  min="0"
                  placeholder={!formData.attendance ? "Record attendance first" : "0"}
                />
              </div>

              {isPioneer && (
                <div className="form-group">
                  <label><FileText size={16} style={{ verticalAlign: 'middle', marginRight: '8px' }} /> Publications</label>
                  <input 
                    type="number" 
                    name="publications" 
                    value={formData.publications} 
                    onChange={handleChange} 
                    min="0"
                    placeholder={!formData.attendance ? "Record attendance first" : "0"}
                  />
                </div>
              )}
            </div>

            <section style={{ marginBottom: '40px', opacity: formData.attendance ? 1 : 0.5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '1.125rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <BookOpen size={18} color="var(--primary)" /> Bible Studies Met ({selectedStudents.length})
                </h3>
                {formData.attendance && (
                  <button 
                    type="button" 
                    onClick={() => setIsAddingStudent(true)}
                    style={{ fontSize: '0.8125rem', color: 'var(--primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', background: 'none' }}
                  >
                    <PlusCircle size={14} /> Quick Add
                  </button>
                )}
              </div>

              <div style={{ 
                pointerEvents: formData.attendance ? 'auto' : 'none',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '10px'
              }}>
                {bibleStudents.length > 0 ? (
                  bibleStudents.map(student => {
                    const isSelected = selectedStudents.includes(student.id);
                    return (
                      <button 
                        key={student.id}
                        type="button"
                        onClick={() => toggleStudent(student.id)}
                        style={{
                          padding: '8px 16px',
                          borderRadius: '20px',
                          border: '1px solid',
                          borderColor: isSelected ? 'var(--primary)' : 'var(--border)',
                          backgroundColor: isSelected ? 'var(--primary)' : 'white',
                          color: isSelected ? 'white' : 'var(--text)',
                          fontSize: '0.875rem',
                          fontWeight: isSelected ? 600 : 400,
                          transition: 'all 0.2s ease',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                      >
                        {student.name}
                        {isSelected && <Check size={14} />}
                      </button>
                    );
                  })
                ) : (
                  <div style={{ width: '100%', padding: '20px', border: '1px dashed var(--border)', borderRadius: '12px', textAlign: 'center' }}>
                    <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>No students in your list yet.</p>
                  </div>
                )}
              </div>
              {!formData.attendance && <p style={{ fontSize: '0.75rem', color: '#991b1b', marginTop: '12px', fontWeight: 600 }}>⚠️ Please record attendance to select students.</p>}
            </section>
          </fieldset>

          {isAddingStudent && (
            <div className="animate-fade" style={{ 
              position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', 
              backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 
            }}>
              <div className="glass card" style={{ maxWidth: '400px', width: '90%', padding: '32px' }}>
                <h3 style={{ marginBottom: '20px' }}>Quick Add Student</h3>
                <div className="form-group" style={{ marginBottom: '24px' }}>
                  <label>Full Name</label>
                  <input 
                    type="text" 
                    value={newStudentName} 
                    onChange={(e) => setNewStudentName(e.target.value)} 
                    placeholder="Enter name"
                    autoFocus
                  />
                </div>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button type="button" onClick={() => setIsAddingStudent(false)} className="btn btn-outline" style={{ flex: 1 }}>Cancel</button>
                  <button type="button" onClick={handleAddStudent} className="btn btn-primary" style={{ flex: 1 }}>Add</button>
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '16px', justifyContent: 'flex-end' }}>
            <Link href="/field-service-report" className="btn btn-outline">Cancel</Link>
            <button type="submit" disabled={isSubmitting} className="btn btn-primary" style={{ padding: '12px 40px' }}>
              {isSubmitting ? 'Saving...' : (editId ? 'Update Report' : 'Save Report')}
            </button>
          </div>
        </form>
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
