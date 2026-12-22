'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, CalendarCheck, Send } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Logo } from '@/components/brand/Logo';
import { ScreenLoader } from './AppShell';

const POINTS = [
  { icon: CalendarCheck, title: 'Log a day in seconds', text: 'Hours, return visits and studies, with big buttons made for your phone.' },
  { icon: BookOpen, title: 'Remember every study', text: 'See what you studied with each student and where to start next time.' },
  { icon: Send, title: 'Send your report in one tap', text: 'By email or WhatsApp, straight from your own phone. Nothing to pay for.' },
];

/**
 * Layout for the login and sign-up pages: a brand panel beside the form on large screens.
 * Signed-in visitors go straight to the dashboard.
 */
export default function AuthShell({ children, holdRedirect = false }: { children: React.ReactNode; holdRedirect?: boolean }) {
  const { fbUser, isInitialized } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (isInitialized && fbUser && !holdRedirect) router.replace('/');
  }, [isInitialized, fbUser, holdRedirect, router]);

  if (!isInitialized || (fbUser && !holdRedirect)) return <ScreenLoader />;

  return (
    <div className="auth">
      <aside className="auth-aside">
        <div className="row" style={{ gap: 10 }}>
          <Logo />
        </div>
        <div>
          <h2>Your field service, simply kept.</h2>
          <ul className="auth-points">
            {POINTS.map(p => (
              <li key={p.title} className="auth-point">
                <span className="auth-point-icon">
                  <p.icon size={18} />
                </span>
                <span>
                  <strong>{p.title}</strong>
                  <span>{p.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p style={{ fontSize: '0.8125rem', color: 'rgba(255,255,255,0.7)' }}>
          Your reports stay in your own private account until you choose to send them.
        </p>
      </aside>
      <main className="auth-main">
        <div className="auth-card fade-in">
          <div className="auth-card-brand">
            <Logo />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
