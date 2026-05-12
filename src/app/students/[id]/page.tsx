'use client';

import React from 'react';
import LayoutWrapper from '@/components/LayoutWrapper';
import { useApp } from '@/context/AppContext';
import { useParams, useRouter } from 'next/navigation';
import { Phone, MessageSquare, ArrowLeft, User, CalendarDays } from 'lucide-react';

export default function StudentDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const { bibleStudents } = useApp();
  
  const id = typeof params.id === 'string' ? params.id : Array.isArray(params.id) ? params.id[0] : '';
  const student = bibleStudents.find(s => s.id === id);

  if (!student) {
    return (
      <LayoutWrapper>
        <div style={{ padding: '60px', textAlign: 'center' }}>
          <p style={{ color: 'var(--text-muted)', marginBottom: '20px' }}>Student not found.</p>
          <button onClick={() => router.push('/students')} className="btn btn-outline">
            <ArrowLeft size={18} /> Back to Students
          </button>
        </div>
      </LayoutWrapper>
    );
  }

  const handleCall = () => {
    if (student.phoneNumber) window.location.href = `tel:${student.phoneNumber}`;
  };

  const handleWhatsApp = () => {
    if (student.phoneNumber) {
      const cleanNum = student.phoneNumber.replace(/\D/g, '');
      window.open(`https://wa.me/${cleanNum}`, '_blank');
    }
  };

  return (
    <LayoutWrapper>
      <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        <header style={{ marginBottom: '40px', display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button 
            onClick={() => router.push('/students')} 
            style={{ 
              background: 'white', 
              border: '1px solid var(--border)',
              color: 'var(--text-muted)', 
              padding: '10px', 
              borderRadius: '12px', 
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
            }}
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h2 style={{ fontSize: '1.75rem' }}>Student Profile</h2>
            <p style={{ color: 'var(--text-muted)' }}>Details and contact options</p>
          </div>
        </header>

        <div className="glass card animate-fade" style={{ padding: '40px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '120px', background: 'linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%)', zIndex: 0 }}></div>
          
          <div style={{ width: '100px', height: '100px', borderRadius: '50%', backgroundColor: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', border: '4px solid white', boxShadow: 'var(--shadow)', zIndex: 1, marginBottom: '24px', marginTop: '40px' }}>
            <User size={48} />
          </div>

          <h3 style={{ fontSize: '2rem', marginBottom: '8px', zIndex: 1, fontWeight: 700 }}>{student.name}</h3>
          
          <div style={{ display: 'flex', gap: '8px', marginBottom: '32px', flexWrap: 'wrap', justifyContent: 'center', zIndex: 1 }}>
            {student.meetingDays?.map(day => (
              <span key={day} style={{ fontSize: '0.875rem', padding: '6px 14px', backgroundColor: 'var(--secondary)', borderRadius: '20px', color: 'var(--primary)', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CalendarDays size={14} /> {day}
              </span>
            ))}
          </div>

          {student.phoneNumber ? (
            <div style={{ width: '100%', maxWidth: '400px', display: 'flex', flexDirection: 'column', gap: '20px', zIndex: 1 }}>
              <div style={{ padding: '16px', backgroundColor: '#f9fafb', borderRadius: '12px', border: '1px solid var(--border)' }}>
                 <p style={{ fontSize: '1.25rem', color: 'var(--text)', fontWeight: 600, letterSpacing: '0.5px' }}>{student.phoneNumber}</p>
                 <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px', textTransform: 'uppercase', letterSpacing: '1px' }}>Contact Number</p>
              </div>
              
              <div className={student.isWhatsApp ? "grid-responsive-1-1" : ""} style={!student.isWhatsApp ? { display: 'grid', gridTemplateColumns: '1fr', gap: '16px' } : undefined}>
                <button onClick={handleCall} className="btn btn-outline" style={{ width: '100%', height: '54px', fontSize: '1.125rem' }}>
                  <Phone size={20} /> Call
                </button>
                {student.isWhatsApp && (
                  <button onClick={handleWhatsApp} className="btn" style={{ width: '100%', height: '54px', fontSize: '1.125rem', backgroundColor: '#25D366', color: 'white' }}>
                    <MessageSquare size={20} /> WhatsApp
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div style={{ padding: '24px', backgroundColor: 'var(--secondary)', borderRadius: '12px', width: '100%', maxWidth: '400px', zIndex: 1 }}>
              <p style={{ color: 'var(--text-muted)' }}>No contact number provided for this student.</p>
            </div>
          )}
        </div>
      </div>
    </LayoutWrapper>
  );
}
