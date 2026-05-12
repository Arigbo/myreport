'use client';

import React, { useState, useMemo } from 'react';
import LayoutWrapper from '@/components/LayoutWrapper';
import { useApp } from '@/context/AppContext';
import { 
  UserPlus, Trash2, Calendar, User, Search, Check, X, 
  Phone, MessageSquare, ExternalLink, AlertCircle 
} from 'lucide-react';
import Link from 'next/link';

export default function StudentsPage() {
  const { bibleStudents, addBibleStudent, deleteBibleStudent } = useApp();
  const [isAdding, setIsAdding] = useState(false);
  const [newStudent, setNewStudent] = useState({ 
    name: '', 
    meetingDays: [] as string[],
    phoneNumber: '',
    isWhatsApp: false
  });
  const [search, setSearch] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Custom'];

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newStudent.meetingDays.length === 0) {
      alert("Please select at least one meeting day.");
      return;
    }
    await addBibleStudent(newStudent);
    setNewStudent({ name: '', meetingDays: [], phoneNumber: '', isWhatsApp: false });
    setIsAdding(false);
  };

  const toggleDay = (day: string) => {
    setNewStudent(prev => ({
      ...prev,
      meetingDays: prev.meetingDays.includes(day) 
        ? prev.meetingDays.filter(d => d !== day)
        : [...prev.meetingDays, day]
    }));
  };

  const filteredStudents = bibleStudents.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <LayoutWrapper>
      <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
        <header style={{ marginBottom: '40px', display: 'flex', flexWrap: 'wrap', gap: '16px', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: '1.75rem' }}>Bible Students</h2>
            <p style={{ color: 'var(--text-muted)' }}>Manage your list of Bible studies and their contact details.</p>
          </div>
          <button onClick={() => setIsAdding(true)} className="btn btn-primary">
            <UserPlus size={18} /> Add New Student
          </button>
        </header>

        {isAdding && (
          <div className="animate-fade" style={{ 
            position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', 
            backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
          }}>
            <form onSubmit={handleAdd} className="glass card" style={{ maxWidth: '450px', width: '90%', padding: '32px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <h3 style={{ margin: 0 }}>Add Bible Student</h3>
                <button type="button" onClick={() => setIsAdding(false)} style={{ background: 'none', color: 'var(--text-muted)' }}><X size={20} /></button>
              </div>
              
              <div className="form-group" style={{ marginBottom: '20px' }}>
                <label>Student Name</label>
                <input 
                  type="text" 
                  value={newStudent.name} 
                  onChange={(e) => setNewStudent({...newStudent, name: e.target.value})}
                  placeholder="Full Name"
                  required 
                  autoFocus
                />
              </div>

              <div className="grid-responsive-2-1" style={{ gap: '12px', marginBottom: '24px' }}>
                <div className="form-group">
                  <label>Phone Number</label>
                  <input 
                    type="tel" 
                    value={newStudent.phoneNumber} 
                    onChange={(e) => setNewStudent({...newStudent, phoneNumber: e.target.value})}
                    placeholder="+234..."
                  />
                </div>
                <div className="form-group" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
                  <label style={{ fontSize: '0.75rem' }}>WhatsApp?</label>
                  <label className="switch">
                    <input 
                      type="checkbox" 
                      checked={newStudent.isWhatsApp} 
                      onChange={(e) => setNewStudent({...newStudent, isWhatsApp: e.target.checked})}
                    />
                    <span className="slider round"></span>
                  </label>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '32px' }}>
                <label style={{ marginBottom: '12px' }}>Meeting Days (Select multiple)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {days.map(day => {
                    const isSelected = newStudent.meetingDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        style={{
                          padding: '8px 12px',
                          borderRadius: '8px',
                          fontSize: '0.8125rem',
                          border: '1px solid',
                          borderColor: isSelected ? 'var(--primary)' : 'var(--border)',
                          backgroundColor: isSelected ? 'var(--secondary)' : 'white',
                          color: isSelected ? 'var(--primary)' : 'var(--text)',
                          fontWeight: isSelected ? 600 : 400,
                          transition: 'all 0.2s ease'
                        }}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px' }}>
                <button type="button" onClick={() => setIsAdding(false)} className="btn btn-outline" style={{ flex: 1 }}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Save Student</button>
              </div>
            </form>
          </div>
        )}

        <div className="glass card" style={{ padding: '32px' }}>
          <div style={{ position: 'relative', marginBottom: '32px' }}>
            <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input 
              type="text" 
              placeholder="Search students..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: '48px' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {filteredStudents.length > 0 ? filteredStudents.map(student => (
              <Link key={student.id} href={`/students/${student.id}`} style={{ display: 'block' }}>
                <div className="glass card" style={{ 
                  display: 'flex', 
                  flexDirection: 'row',
                  alignItems: 'center',
                  padding: '20px 24px', 
                  transition: 'transform 0.2s, box-shadow 0.2s, border-color 0.2s',
                  position: 'relative',
                  overflow: 'hidden',
                  gap: '24px'
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.transform = 'translateY(-2px)';
                  e.currentTarget.style.boxShadow = 'var(--shadow)';
                  e.currentTarget.style.borderColor = 'var(--primary)';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.transform = 'none';
                  e.currentTarget.style.boxShadow = 'none';
                  e.currentTarget.style.borderColor = 'var(--border)';
                }}
                >
                  <div style={{ position: 'absolute', top: 0, left: 0, width: '4px', height: '100%', background: 'linear-gradient(180deg, var(--primary), var(--accent))' }}></div>
                  
                  <div style={{ 
                    width: '56px', height: '56px', borderRadius: '50%', 
                    backgroundColor: 'var(--secondary)', 
                    display: 'flex', alignItems: 'center', justifyContent: 'center', 
                    color: 'var(--primary)',
                    flexShrink: 0
                  }}>
                    <User size={28} strokeWidth={1.5} />
                  </div>
                  
                  <div style={{ flex: 1 }}>
                    <h4 style={{ fontSize: '1.25rem', marginBottom: '4px', fontWeight: 600 }}>{student.name}</h4>
                    {student.phoneNumber && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                        {student.isWhatsApp ? <MessageSquare size={14} color="#25D366" /> : <Phone size={14} />}
                        {student.phoneNumber}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', flex: 1 }}>
                    {student.meetingDays?.map(day => (
                      <span key={day} style={{ 
                        fontSize: '0.75rem', padding: '4px 10px', 
                        backgroundColor: 'var(--secondary)', 
                        borderRadius: '20px', color: 'var(--primary)',
                        fontWeight: 500
                      }}>
                        {day}
                      </span>
                    ))}
                  </div>

                  <button 
                    onClick={(e) => {
                      e.preventDefault();
                      setDeleteConfirmId(student.id);
                    }}
                    style={{ 
                      color: 'var(--text-muted)', background: 'none', padding: '10px', 
                      borderRadius: '8px', transition: 'all 0.2s', marginLeft: 'auto'
                    }}
                    onMouseOver={(e) => {
                      e.currentTarget.style.backgroundColor = '#fee2e2';
                      e.currentTarget.style.color = '#ef4444';
                    }}
                    onMouseOut={(e) => {
                      e.currentTarget.style.backgroundColor = 'transparent';
                      e.currentTarget.style.color = 'var(--text-muted)';
                    }}
                  >
                    <Trash2 size={20} />
                  </button>
                </div>
              </Link>
            )) : (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '60px' }}>
                <p style={{ color: 'var(--text-muted)' }}>No Bible students found.</p>
              </div>
            )}
          </div>
        </div>

        {deleteConfirmId && (
          <div className="animate-fade" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
            <div className="glass card" style={{ maxWidth: '400px', width: '90%', padding: '32px', textAlign: 'center' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', backgroundColor: '#fee2e2', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
                <Trash2 size={32} />
              </div>
              <h3 style={{ marginBottom: '12px' }}>Delete Student?</h3>
              <p style={{ color: 'var(--text-muted)', marginBottom: '32px' }}>Are you sure you want to delete this student? This action cannot be undone.</p>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button onClick={() => setDeleteConfirmId(null)} className="btn btn-outline" style={{ flex: 1 }}>Cancel</button>
                <button 
                  onClick={() => {
                    deleteBibleStudent(deleteConfirmId);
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
