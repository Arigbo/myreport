'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { ArrowLeft, ArrowRight, Mail, Phone, User, UserCheck } from 'lucide-react';
import { auth, db } from '@/lib/firebase';
import { authErrorMessage } from '@/lib/authErrors';
import { isEmail } from '@/lib/validation';
import type { Role } from '@/lib/types';
import AuthShell from '@/components/shell/AuthShell';
import Notice from '@/components/ui/Notice';
import PasswordInput from '@/components/ui/PasswordInput';
import { DayChips, RolePicker, ScheduleEditor } from '@/components/ProfileFields';

const STEPS = ['About you', 'Your group overseer', 'Field service schedule'];

export default function SignUpPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'baptised' as Role,
    overseerName: '',
    overseerEmail: '',
    overseerPhone: '',
  });
  const [schedule, setSchedule] = useState<{ day: string; startTime: string }[]>([]);
  const [preferredDays, setPreferredDays] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setError('');
  };

  const validateStep = (s: number) => {
    if (s === 0) {
      if (!form.name.trim()) return 'Enter your name.';
      if (!isEmail(form.email.trim())) return 'Enter a valid email address.';
      if (form.password.length < 6) return 'Choose a password with at least 6 characters.';
    }
    if (s === 1 && form.overseerEmail.trim() && !isEmail(form.overseerEmail.trim())) {
      return "The overseer's email address doesn't look right.";
    }
    return '';
  };

  const createAccount = async () => {
    setCreating(true);
    setError('');
    let created = false;
    try {
      const { user } = await createUserWithEmailAndPassword(auth, form.email.trim(), form.password);
      created = true;
      const profile = {
        name: form.name.trim(),
        email: user.email || form.email.trim(),
        role: form.role,
        overseerName: form.overseerName.trim(),
        overseerEmail: form.overseerEmail.trim(),
        overseerPhone: form.overseerPhone.trim(),
        congregationSchedule: schedule,
        preferredDays,
        createdAt: new Date().toISOString(),
      };
      // The account exists now, so a failed profile write mustn't strand the user here: try once more,
      // then carry on (the app creates a starter profile, and everything can be set in Settings).
      await setDoc(doc(db, 'users', user.uid), profile).catch(() => setDoc(doc(db, 'users', user.uid), profile)).catch(err => {
        console.error('Could not save the profile at sign-up:', err);
      });
      router.replace('/');
    } catch (err) {
      setError(authErrorMessage(err));
      if (!created) {
        setCreating(false);
        // Account problems (email in use, weak password) belong to the first step.
        const code = (err as { code?: string }).code ?? '';
        if (/email|password/.test(code)) setStep(0);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = validateStep(step);
    if (problem) return setError(problem);
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      return;
    }
    createAccount();
  };

  return (
    <AuthShell holdRedirect={creating}>
      <div className="steps" aria-hidden="true">
        {STEPS.map((_, i) => (
          <span key={i} className={i <= step ? 'done' : ''} />
        ))}
      </div>
      <p className="page-eyebrow">
        Step {step + 1} of {STEPS.length}
      </p>
      <h1 className="auth-title">
        {step === 0 ? (
          <>
            Create your <em>account.</em>
          </>
        ) : (
          STEPS[step]
        )}
      </h1>
      <p className="auth-subtitle">
        {step === 0 && 'It takes a minute. Everything stays in your own private account.'}
        {step === 1 && 'Used to fill in your monthly report by email or WhatsApp. You can skip this and add it later.'}
        {step === 2 && "Optional. Add your congregation's times to get calendar reminders from Settings later."}
      </p>

      {error && <Notice tone="error" className="mb-2">{error}</Notice>}

      <form onSubmit={handleSubmit} noValidate key={step} className="fade-in">
        {step === 0 && (
          <>
            <div className="field">
              <label htmlFor="name">Full name</label>
              <div className="input-wrap">
                <User size={18} />
                <input id="name" maxLength={200} autoComplete="name" value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Grace Okafor" />
              </div>
            </div>
            <div className="field">
              <label htmlFor="email">Email address</label>
              <div className="input-wrap">
                <Mail size={18} />
                <input
                  id="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={e => set('email', e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <PasswordInput
                id="password"
                autoComplete="new-password"
                value={form.password}
                onChange={e => set('password', e.target.value)}
                placeholder="At least 6 characters"
              />
            </div>
            <div className="field">
              <span className="label">Publisher role</span>
              <RolePicker value={form.role} onChange={r => set('role', r)} />
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="field">
              <label htmlFor="ov-name">Overseer&apos;s name</label>
              <div className="input-wrap">
                <UserCheck size={18} />
                <input id="ov-name" maxLength={200} value={form.overseerName} onChange={e => set('overseerName', e.target.value)} placeholder="e.g. Brother Adeyemi" />
              </div>
            </div>
            <div className="field">
              <label htmlFor="ov-email">Email</label>
              <div className="input-wrap">
                <Mail size={18} />
                <input
                  id="ov-email"
                  type="email"
                  inputMode="email"
                  value={form.overseerEmail}
                  onChange={e => set('overseerEmail', e.target.value)}
                  placeholder="overseer@example.com"
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="ov-phone">WhatsApp number</label>
              <div className="input-wrap">
                <Phone size={18} />
                <input
                  id="ov-phone"
                  type="tel"
                  inputMode="tel"
                  value={form.overseerPhone}
                  onChange={e => set('overseerPhone', e.target.value)}
                  placeholder="+234 801 234 5678" maxLength={40}
                />
              </div>
              <p className="hint">Include the country code so WhatsApp opens the right chat.</p>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="field">
              <span className="label">Meetings for field service</span>
              <ScheduleEditor schedule={schedule} onChange={setSchedule} />
            </div>
            <div className="field">
              <span className="label">Days you like to go</span>
              <DayChips value={preferredDays} onChange={setPreferredDays} label="Days you like to go" />
            </div>
          </>
        )}

        <div className="row mt-3" style={{ gap: 10 }}>
          {step > 0 && (
            <button type="button" className="btn btn-secondary btn-lg" onClick={() => { setError(''); setStep(step - 1); }} disabled={creating}>
              <ArrowLeft size={18} /> Back
            </button>
          )}
          <button type="submit" className="btn btn-primary btn-lg grow" disabled={creating}>
            {creating && <span className="spinner spinner-sm" />}
            {creating ? 'Setting up…' : step < STEPS.length - 1 ? (
              <>
                {step === 1 && !form.overseerName && !form.overseerEmail && !form.overseerPhone ? 'Skip for now' : 'Continue'} <ArrowRight size={18} />
              </>
            ) : (
              'Create account'
            )}
          </button>
        </div>
      </form>

      <p className="auth-switch">
        Already have an account? <Link href="/login">Log in</Link>
      </p>
    </AuthShell>
  );
}
