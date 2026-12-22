'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { LogIn, Mail } from 'lucide-react';
import { auth } from '@/lib/firebase';
import { authErrorMessage } from '@/lib/authErrors';
import AuthShell from '@/components/shell/AuthShell';
import Notice from '@/components/ui/Notice';
import PasswordInput from '@/components/ui/PasswordInput';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  // Password reset emails are part of Firebase Authentication's free plan.
  const handleForgotPassword = async () => {
    setError('');
    setNotice('');
    const address = email.trim();
    if (!address) {
      setError('Type your email address above, then tap “Forgot password?” again.');
      return;
    }
    setResetting(true);
    const sent = `If there's an account for ${address}, a reset link is on its way. Check your inbox and spam folder.`;
    try {
      await sendPasswordResetEmail(auth, address);
      setNotice(sent);
    } catch (err) {
      // Don't reveal whether an account exists for this address.
      if ((err as { code?: string }).code === 'auth/user-not-found') setNotice(sent);
      else setError(authErrorMessage(err));
    } finally {
      setResetting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!email.trim() || !password) {
      setError('Enter your email address and password.');
      return;
    }
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      router.replace('/');
    } catch (err) {
      setError(authErrorMessage(err));
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <h1 className="auth-title">Welcome back</h1>
      <p className="auth-subtitle">Log in to keep your field service up to date.</p>

      {error && <Notice tone="error" className="mb-2">{error}</Notice>}
      {notice && <Notice tone="success" className="mb-2">{notice}</Notice>}

      <form onSubmit={handleLogin} noValidate>
        <div className="field">
          <label htmlFor="email">Email address</label>
          <div className="input-wrap">
            <Mail size={18} />
            <input
              id="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>
        </div>

        <div className="field">
          <div className="row row-between" style={{ marginBottom: 6 }}>
            <label htmlFor="password" style={{ margin: 0 }}>Password</label>
            <button type="button" className="section-link" onClick={handleForgotPassword} disabled={resetting}>
              {resetting ? 'Sending…' : 'Forgot password?'}
            </button>
          </div>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Your password"
            required
          />
        </div>

        <button type="submit" className="btn btn-primary btn-lg btn-block mt-3" disabled={loading}>
          {loading ? <span className="spinner spinner-sm" style={{ borderTopColor: '#fff' }} /> : <LogIn size={18} />}
          {loading ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <p className="auth-switch">
        New to MyReport? <Link href="/signup">Create an account</Link>
      </p>
    </AuthShell>
  );
}
