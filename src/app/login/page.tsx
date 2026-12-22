'use client';

import React, { useState } from 'react';
import { auth } from '@/lib/firebase';
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { authErrorMessage } from '@/lib/authErrors';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Mail, Lock, LogIn, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const router = useRouter();

  // Password reset emails are part of Firebase Authentication's free plan.
  const handleForgotPassword = async () => {
    setError('');
    setNotice('');
    if (!email.trim()) {
      setError('Enter your email address above, then tap "Forgot password?" again.');
      return;
    }
    const sent = `If an account exists for ${email.trim()}, a reset link is on its way. Check your inbox and spam folder.`;
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice(sent);
    } catch (err) {
      // Don't reveal whether an account exists for this address.
      if ((err as { code?: string }).code === 'auth/user-not-found') setNotice(sent);
      else setError(authErrorMessage(err));
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      router.push('/');
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ 
      minHeight: '100vh', 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center',
      backgroundColor: '#f9fafb',
      padding: '20px'
    }}>
      <div className="glass card" style={{ maxWidth: '450px', width: '100%', padding: '40px' }}>
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{ 
            width: '64px', 
            height: '64px', 
            borderRadius: '16px', 
            backgroundImage: 'url(/my_report_logo_1778425308183.png)',
            backgroundSize: 'cover',
            margin: '0 auto 16px'
          }}></div>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 700 }}>Welcome Back</h2>
          <p style={{ color: 'var(--text-muted)' }}>Log in to your MyReport account</p>
        </div>

        {error && (
          <div style={{ 
            padding: '12px', 
            backgroundColor: '#fee2e2', 
            color: '#991b1b', 
            borderRadius: '12px', 
            marginBottom: '24px',
            fontSize: '0.875rem',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <AlertCircle size={16} /> {error}
          </div>
        )}

        {notice && (
          <div className="notice success" style={{ marginBottom: '24px' }}>
            <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} /> <span>{notice}</span>
          </div>
        )}

        <form onSubmit={handleLogin}>
          <div className="form-group" style={{ marginBottom: '20px' }}>
            <label><Mail size={14} style={{ marginRight: '6px' }} /> Email Address</label>
            <input 
              type="email" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
              placeholder="you@example.com"
              required 
            />
          </div>

          <div className="form-group" style={{ marginBottom: '32px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <label><Lock size={14} style={{ marginRight: '6px' }} /> Password</label>
              <button type="button" onClick={handleForgotPassword} style={{ background: 'none', color: 'var(--primary)', fontSize: '0.8125rem', fontWeight: 600 }}>
                Forgot password?
              </button>
            </div>
            <input 
              type="password" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              placeholder="••••••••"
              required 
            />
          </div>

          <button 
            type="submit" 
            className="btn btn-primary" 
            style={{ width: '100%', padding: '14px' }}
            disabled={loading}
          >
            {loading ? 'Logging in...' : (
              <>
                <LogIn size={18} style={{ marginRight: '8px' }} /> Log In
              </>
            )}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '24px', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
          Don't have an account? <Link href="/signup" style={{ color: 'var(--primary)', fontWeight: 600 }}>Sign up here</Link>
        </p>
      </div>
    </div>
  );
}
