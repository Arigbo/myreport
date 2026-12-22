'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { Logo } from '@/components/brand/Logo';
import { ScreenLoader } from './AppShell';

const POINTS = [
  { title: 'Log a day in seconds', text: 'Hours, return visits and studies, with big buttons made for your phone.' },
  { title: 'Remember every study', text: 'See what you studied with each student and where to start next time.' },
  { title: 'Send your report in one tap', text: 'By email or WhatsApp, straight from your own phone. Nothing to pay for.' },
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
        <Logo />
        <div>
          <h2>
            Your field service, <em>simply kept.</em>
          </h2>
          <ol className="auth-points">
            {POINTS.map(p => (
              <li key={p.title} className="auth-point">
                <span>
                  <strong>{p.title}</strong>
                  <span>{p.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
        <p className="auth-footnote">Your reports stay in your own private account until you choose to send them.</p>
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
