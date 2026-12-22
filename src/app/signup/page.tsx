'use client';

import React, { useState } from 'react';
import { auth, db } from '@/lib/firebase';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { authErrorMessage } from '@/lib/authErrors';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  User, Mail, Lock, ChevronRight, ChevronLeft,
  UserCheck, Calendar, MapPin, X, Phone
} from 'lucide-react';

export default function SignUp() {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'baptised',
    overseerName: '',
    overseerEmail: '',
    overseerPhone: ''
  });

  const [schedule, setSchedule] = useState<{ day: string, startTime: string }[]>([]);
  const [preferredDays, setPreferredDays] = useState<string[]>([]);
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  const handleNext = () => {
    if (step === 1 && (!formData.name.trim() || !formData.email.trim() || !formData.password)) {
      setError('Please fill in all personal details.');
      return;
    }
    if (step === 1 && formData.password.length < 6) {
      setError('Choose a password with at least 6 characters.');
      return;
    }
    if (step === 2 && formData.overseerEmail && !/^\S+@\S+\.\S+$/.test(formData.overseerEmail.trim())) {
      setError("The overseer's email address doesn't look right.");
      return;
    }
    setError('');
    setStep(step + 1);
  };

  const handlePrev = () => {
    setError('');
    setStep(step - 1);
  };

  const togglePreferredDay = (day: string) => {
    setPreferredDays(prev => 
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]
    );
  };

  const updateSchedule = (day: string, startTime: string) => {
    if (startTime) {
      setSchedule(prev => {
        const existing = prev.find(s => s.day === day);
        if (existing) {
          return prev.map(s => s.day === day ? { ...s, startTime } : s);
        }
        return [...prev, { day, startTime }];
      });
    } else {
      setSchedule(prev => prev.filter(s => s.day !== day));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, formData.email.trim(), formData.password);
      const user = userCredential.user;

      await setDoc(doc(db, 'users', user.uid), {
        name: formData.name.trim(),
        email: user.email || formData.email.trim(),
        role: formData.role,
        overseerName: formData.overseerName.trim(),
        overseerEmail: formData.overseerEmail.trim(),
        overseerPhone: formData.overseerPhone.trim(),
        congregationSchedule: schedule,
        preferredDays: preferredDays,
        createdAt: new Date().toISOString()
      });

      router.push('/');
    } catch (err) {
      setError(authErrorMessage(err));
      setStep(1); // Go back to start if auth fails
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', backgroundColor: 'var(--secondary)' }}>
      <div className="glass card" style={{ maxWidth: '500px', width: '100%', padding: '40px' }}>
        <header style={{ textAlign: 'center', marginBottom: '32px' }}>
          <h1 className="gradient-text" style={{ fontSize: '2.5rem', marginBottom: '8px' }}>MyReport</h1>
          <p style={{ color: 'var(--text-muted)' }}>
            Step {step} of 3: {step === 1 ? 'Personal Details' : step === 2 ? 'Overseer Details' : 'Field Service Schedule'}
          </p>
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginTop: '16px' }}>
            {[1, 2, 3].map(s => (
              <div key={s} style={{ 
                width: '40px', height: '4px', borderRadius: '2px', 
                backgroundColor: s <= step ? 'var(--primary)' : 'var(--border)',
                transition: 'background-color 0.3s ease'
              }} />
            ))}
          </div>
        </header>

        {error && (
          <div style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '12px', borderRadius: '8px', marginBottom: '24px', fontSize: '0.875rem' }}>
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="animate-fade">
            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label>Full Name</label>
              <div style={{ position: 'relative' }}>
                <User size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input 
                  type="text" 
                  placeholder="John Doe" 
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  style={{ paddingLeft: '48px' }}
                />
              </div>
            </div>
            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label>Email Address</label>
              <div style={{ position: 'relative' }}>
                <Mail size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input 
                  type="email" 
                  placeholder="name@example.com" 
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  style={{ paddingLeft: '48px' }}
                />
              </div>
            </div>
            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label>Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input 
                  type="password" 
                  placeholder="••••••••" 
                  value={formData.password}
                  onChange={(e) => setFormData({...formData, password: e.target.value})}
                  style={{ paddingLeft: '48px' }}
                />
              </div>
            </div>
            <div className="form-group" style={{ marginBottom: '32px' }}>
              <label>Publisher Role</label>
              <select 
                value={formData.role}
                onChange={(e) => setFormData({...formData, role: e.target.value})}
              >
                <option value="baptised">Publisher</option>
                <option value="auxiliary">Auxiliary Pioneer</option>
                <option value="regular">Regular Pioneer</option>
                <option value="special">Special Pioneer</option>
              </select>
            </div>
            <button onClick={handleNext} className="btn btn-primary" style={{ width: '100%', gap: '8px' }}>
              Next Step <ChevronRight size={18} />
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="animate-fade">
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '20px' }}>
              Used to send your monthly report by email or WhatsApp. You can skip this and add it later in Settings.
            </p>
            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label>Group Overseer's Name</label>
              <div style={{ position: 'relative' }}>
                <UserCheck size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input 
                  type="text" 
                  placeholder="Br. Overseer" 
                  value={formData.overseerName}
                  onChange={(e) => setFormData({...formData, overseerName: e.target.value})}
                  style={{ paddingLeft: '48px' }}
                />
              </div>
            </div>
            <div className="form-group" style={{ marginBottom: '20px' }}>
              <label>Overseer's Email Address</label>
              <div style={{ position: 'relative' }}>
                <Mail size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input 
                  type="email" 
                  placeholder="overseer@example.com" 
                  value={formData.overseerEmail}
                  onChange={(e) => setFormData({...formData, overseerEmail: e.target.value})}
                  style={{ paddingLeft: '48px' }}
                />
              </div>
            </div>
            <div className="form-group" style={{ marginBottom: '32px' }}>
              <label>Overseer's WhatsApp Number</label>
              <div style={{ position: 'relative' }}>
                <Phone size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="tel"
                  placeholder="+234 801 234 5678"
                  value={formData.overseerPhone}
                  onChange={(e) => setFormData({...formData, overseerPhone: e.target.value})}
                  style={{ paddingLeft: '48px' }}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button onClick={handlePrev} className="btn btn-outline" style={{ flex: 1, gap: '8px' }}>
                <ChevronLeft size={18} /> Back
              </button>
              <button onClick={handleNext} className="btn btn-primary" style={{ flex: 1, gap: '8px' }}>
                Next <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="animate-fade">
            <div style={{ marginBottom: '24px' }}>
              <label style={{ fontSize: '0.875rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <MapPin size={16} /> Congregation Field Service Day and Time
              </label>
              <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: '12px', padding: '12px' }}>
                {days.map(day => {
                  const daySchedule = schedule.find(s => s.day === day);
                  return (
                    <div key={day} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                      <span style={{ fontSize: '0.875rem' }}>{day}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input 
                          type="time" 
                          value={daySchedule?.startTime || ''}
                          onChange={(e) => updateSchedule(day, e.target.value)}
                          style={{ width: 'auto', padding: '4px 8px', borderRadius: '6px', fontSize: '0.75rem' }}
                        />
                        {daySchedule?.startTime && (
                          <button 
                            type="button" 
                            onClick={() => updateSchedule(day, '')}
                            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            title="Clear time"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ marginBottom: '24px' }}>
              <label style={{ fontSize: '0.875rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <Calendar size={16} /> Days You Like to Go
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {days.map(day => {
                  const isSelected = preferredDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => togglePreferredDay(day)}
                      style={{
                        padding: '6px 12px', borderRadius: '20px', fontSize: '0.75rem',
                        border: '1px solid', borderColor: isSelected ? 'var(--primary)' : 'var(--border)',
                        backgroundColor: isSelected ? 'var(--secondary)' : 'white',
                        color: isSelected ? 'var(--primary)' : 'var(--text-muted)'
                      }}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginBottom: '24px' }}>
              After signing up, you can add these times to your phone's calendar from Settings to get reminders.
            </p>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button onClick={handlePrev} className="btn btn-outline" style={{ flex: 1 }}>
                Back
              </button>
              <button onClick={handleSubmit} disabled={loading} className="btn btn-primary" style={{ flex: 1 }}>
                {loading ? 'Creating...' : 'Finish Setup'}
              </button>
            </div>
          </div>
        )}

        <p style={{ textAlign: 'center', marginTop: '32px', fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Already have an account? <Link href="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>Login</Link>
        </p>
      </div>
    </div>
  );
}
