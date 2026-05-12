'use client';

import React, { useState, useEffect } from 'react';
import LayoutWrapper from '@/components/LayoutWrapper';
import { useApp } from '@/context/AppContext';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, Send, Mail, X, ArrowLeft, Lock } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';

function PreviewContent() {
  const { user, updateUser, finalizeMonthWithTotals } = useApp();
  const router = useRouter();
  const searchParams = useSearchParams();

  const month = searchParams.get('month') || '';
  const attendanceCount = Number(searchParams.get('attendanceCount')) || 0;
  const hours = Number(searchParams.get('hours')) || 0;
  const returnVisits = Number(searchParams.get('rvs')) || 0;
  const bibleStudies = Number(searchParams.get('studies')) || 0;
  const publications = Number(searchParams.get('pubs')) || 0;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // Overseer modal
  const [showOverseerModal, setShowOverseerModal] = useState(false);
  const [overseerEmailInput, setOverseerEmailInput] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailError, setEmailError] = useState('');

  useEffect(() => {
    // Auto-prompt if no overseer email set
    if (user && !user.overseerEmail) {
      setShowOverseerModal(true);
    }
  }, [user]);

  if (!month) {
    return (
      <LayoutWrapper>
        <div style={{ maxWidth: '600px', margin: '80px auto', textAlign: 'center', padding: '40px' }}>
          <AlertCircle size={48} color="#dc2626" style={{ marginBottom: '16px' }} />
          <h2 style={{ marginBottom: '12px' }}>Invalid Preview</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '32px' }}>No report data found. Please go back and fill in your monthly totals.</p>
          <Link href="/new-report" className="btn btn-primary">← Go Back</Link>
        </div>
      </LayoutWrapper>
    );
  }

  const monthLabel = new Date(month + '-02').toLocaleString('default', { month: 'long', year: 'numeric' });

  const handleSaveOverseerEmail = async () => {
    if (!overseerEmailInput.includes('@')) {
      setEmailError('Please enter a valid email address.');
      return;
    }
    setEmailError('');
    setSavingEmail(true);
    try {
      await updateUser({ overseerEmail: overseerEmailInput });
      setShowOverseerModal(false);
    } catch (err: any) {
      setEmailError(err.message);
    } finally {
      setSavingEmail(false);
    }
  };

  const handleConfirmAndSend = async () => {
    if (!user?.overseerEmail) {
      setShowOverseerModal(true);
      return;
    }
    setIsSubmitting(true);
    setError('');
    try {
      await finalizeMonthWithTotals(month, {
        hours,
        returnVisits,
        bibleStudies,
        publications,
        attendance: attendanceCount > 0,
        attendanceCount,
        studentStudyCounts: {}
      });
      setSuccess(true);
    } catch (err: any) {
      setError(err.message);
      setIsSubmitting(false);
    }
  };

  // ── Success ────────────────────────────────────────────────────────────────
  if (success) {
    return (
      <LayoutWrapper>
        <div style={{ maxWidth: '580px', margin: '0 auto' }}>
          <div className="glass card animate-fade" style={{ padding: '60px', textAlign: 'center' }}>
            <div style={{ width: '80px', height: '80px', borderRadius: '50%', backgroundColor: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
              <CheckCircle2 size={40} />
            </div>
            <h3 style={{ marginBottom: '12px', fontSize: '1.5rem', color: '#065f46' }}>Report Sent!</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '8px', lineHeight: '1.6' }}>
              Your report for <strong>{monthLabel}</strong> has been sent to:
            </p>
            <p style={{ fontWeight: 700, color: '#059669', fontSize: '1rem', marginBottom: '32px' }}>{user?.overseerEmail}</p>
            <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginBottom: '32px', lineHeight: '1.5' }}>
              A confirmation email has also been sent to your address. This report is now <strong>locked</strong> — to make any corrections, please speak with your overseer personally.
            </p>
            <Link href="/field-service-report" className="btn btn-primary">View All Reports</Link>
          </div>
        </div>
      </LayoutWrapper>
    );
  }

  // ── Preview ────────────────────────────────────────────────────────────────
  return (
    <LayoutWrapper>
      <div style={{ maxWidth: '580px', margin: '0 auto' }}>
        <header style={{ marginBottom: '32px' }}>
          <button onClick={() => router.back()} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.875rem', cursor: 'pointer', marginBottom: '16px' }}>
            <ArrowLeft size={16} /> Back
          </button>
          <h2 style={{ fontSize: '2rem' }}>Review Report</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            Monthly summary for <strong>{monthLabel}</strong>
          </p>
        </header>

        {error && (
          <div className="animate-fade" style={{ backgroundColor: '#fee2e2', color: '#991b1b', padding: '16px', borderRadius: '12px', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '12px' }}>
            <AlertCircle size={20} />
            <p style={{ fontSize: '0.875rem', fontWeight: 600, margin: 0 }}>{error}</p>
          </div>
        )}

        {/* Totals card */}
        <div className="glass card" style={{ padding: '32px', marginBottom: '20px' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '20px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Your Totals</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
            {[
              { label: 'Days in Ministry', value: attendanceCount },
              { label: 'Hours', value: hours },
              { label: 'Return Visits', value: returnVisits },
              { label: 'Bible Studies', value: bibleStudies },
              { label: 'Publications', value: publications },
            ].map(stat => (
              <div key={stat.label} style={{ padding: '20px', backgroundColor: 'var(--secondary)', borderRadius: '12px', textAlign: 'center' }}>
                <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>{stat.label}</span>
                <span style={{ fontSize: '1.75rem', fontWeight: 700 }}>{stat.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Warning banner */}
        <div style={{ backgroundColor: '#fff7ed', padding: '20px', borderRadius: '12px', border: '1px solid #ffedd5', marginBottom: '20px', display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
          <Lock size={20} color="#c2410c" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <p style={{ fontWeight: 700, color: '#c2410c', margin: '0 0 4px' }}>This action is permanent</p>
            <p style={{ fontSize: '0.875rem', color: '#9a3412', margin: 0, lineHeight: '1.5' }}>
              Once sent, this report is <strong>locked</strong>. You cannot add, edit, or delete entries for this month. If you need to correct anything, you must meet your overseer personally.
            </p>
          </div>
        </div>

        {/* Overseer email */}
        <div style={{ backgroundColor: '#f0fdf4', padding: '16px 20px', borderRadius: '12px', border: '1px solid #bbf7d0', marginBottom: '28px', display: 'flex', alignItems: 'center', gap: '14px' }}>
          <Mail size={20} color="#15803d" style={{ flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <span style={{ fontSize: '0.75rem', color: '#15803d', display: 'block', fontWeight: 600, marginBottom: '2px' }}>Will be sent to Overseer</span>
            {user?.overseerEmail
              ? <span style={{ fontSize: '0.9375rem', color: '#166534', fontWeight: 600 }}>{user.overseerEmail}</span>
              : <span style={{ fontSize: '0.875rem', color: '#dc2626' }}>No overseer email set</span>
            }
          </div>
          <button onClick={() => setShowOverseerModal(true)} className="btn btn-outline" style={{ padding: '6px 14px', fontSize: '0.8125rem', flexShrink: 0 }}>
            {user?.overseerEmail ? 'Change' : 'Add'}
          </button>
        </div>

        {/* Action buttons */}
        <div style={{ display: 'flex', gap: '16px' }}>
          <button onClick={() => router.back()} className="btn btn-outline" style={{ flex: 1 }}>
            Go Back
          </button>
          <button
            onClick={handleConfirmAndSend}
            disabled={isSubmitting || !user?.overseerEmail}
            className="btn btn-primary"
            style={{ flex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
          >
            {isSubmitting ? 'Sending…' : <><Send size={18} /> Confirm & Send</>}
          </button>
        </div>

        {!user?.overseerEmail && (
          <p style={{ fontSize: '0.8125rem', color: '#dc2626', textAlign: 'center', marginTop: '12px' }}>
            You must add your overseer's email before sending.
          </p>
        )}
      </div>

      {/* Overseer email modal */}
      {showOverseerModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px' }}>
          <div className="glass card animate-fade" style={{ width: '100%', maxWidth: '420px', padding: '36px', position: 'relative' }}>
            {user?.overseerEmail && (
              <button onClick={() => setShowOverseerModal(false)} style={{ position: 'absolute', top: '16px', right: '16px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={20} />
              </button>
            )}
            <div style={{ width: '52px', height: '52px', borderRadius: '50%', backgroundColor: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '20px' }}>
              <Mail size={26} />
            </div>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '8px' }}>
              {user?.overseerEmail ? 'Update Overseer Email' : 'Add Overseer Email'}
            </h3>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '24px', lineHeight: '1.5' }}>
              {user?.overseerEmail
                ? `Currently set to: ${user.overseerEmail}`
                : "Your overseer's email is required to send this report."}
            </p>

            <div className="form-group" style={{ marginBottom: '24px' }}>
              <label>Overseer Email Address</label>
              <input
                type="email"
                value={overseerEmailInput}
                onChange={(e) => setOverseerEmailInput(e.target.value)}
                placeholder="overseer@example.com"
                autoFocus
              />
              {emailError && <p style={{ color: '#dc2626', fontSize: '0.8125rem', marginTop: '6px' }}>{emailError}</p>}
            </div>

            <button
              onClick={handleSaveOverseerEmail}
              disabled={!overseerEmailInput || savingEmail}
              className="btn btn-primary"
              style={{ width: '100%' }}
            >
              {savingEmail ? 'Saving…' : 'Save & Continue'}
            </button>
          </div>
        </div>
      )}
    </LayoutWrapper>
  );
}

export default function PreviewPage() {
  return (
    <Suspense fallback={<LayoutWrapper><div style={{ padding: '60px', textAlign: 'center' }}>Loading preview…</div></LayoutWrapper>}>
      <PreviewContent />
    </Suspense>
  );
}
