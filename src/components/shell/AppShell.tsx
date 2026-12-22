'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BarChart3, BookOpen, Disc3, FileText, Home, LogOut, Plus, Settings } from 'lucide-react';
import { signOutAndClear } from '@/lib/firebase';
import { useApp } from '@/context/AppContext';
import { roleLabel } from '@/lib/reportShare';
import { Logo, LogoMark } from '@/components/brand/Logo';

type NavItem = { label: string; short: string; href: string; icon: React.ComponentType<{ size?: number; strokeWidth?: number }>; match: (p: string) => boolean };

const NAV: NavItem[] = [
  { label: 'Dashboard', short: 'Home', href: '/', icon: Home, match: p => p === '/' },
  { label: 'Field service report', short: 'Reports', href: '/field-service-report', icon: FileText, match: p => p.startsWith('/field-service-report') || p.startsWith('/new-report/preview') },
  { label: 'Insights', short: 'Insights', href: '/analysis', icon: BarChart3, match: p => p.startsWith('/analysis') },
  { label: 'Bible students', short: 'Students', href: '/students', icon: BookOpen, match: p => p.startsWith('/students') },
];

export const initials = (name?: string) =>
  (name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]!.toUpperCase())
    .join('') || '·';

/** Whether to show the year-in-review link: December and January. */
const wrapSeason = () => {
  const m = new Date().getMonth();
  return m === 11 || m === 0;
};

/** The year Wrapped looks back on: this year in December, last year in January. */
const wrapYear = () => {
  const now = new Date();
  return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
};

/**
 * The signed-in app: a sidebar on large screens, and a top bar plus a bottom tab bar on phones and tablets.
 * Sends signed-out visitors to the login page.
 */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const { fbUser, user, isInitialized } = useApp();
  const router = useRouter();
  const pathname = usePathname() || '/';

  useEffect(() => {
    if (isInitialized && !fbUser) router.replace('/login');
  }, [isInitialized, fbUser, router]);

  if (!isInitialized || !fbUser) return <ScreenLoader />;

  const handleSignOut = () => {
    signOutAndClear().catch(err => console.error('Sign-out failed:', err));
  };

  const logActive = pathname === '/new-report';

  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Main navigation">
        <Link href="/" className="sidebar-brand" aria-label="MyReport home">
          <Logo />
        </Link>

        <Link href="/new-report" className="btn btn-primary btn-block sidebar-cta">
          <Plus size={18} /> Log activity
        </Link>

        <nav className="nav">
          {NAV.map(item => (
            <Link key={item.href} href={item.href} className="nav-link" aria-current={item.match(pathname) ? 'page' : undefined}>
              <item.icon size={18} />
              {item.label}
            </Link>
          ))}
          {wrapSeason() && (
            <Link href="/wrap" className="nav-link">
              <Disc3 size={18} />
              Your {wrapYear()} Wrapped
            </Link>
          )}
          <p className="nav-section-label">Account</p>
          <Link href="/settings" className="nav-link" aria-current={pathname.startsWith('/settings') ? 'page' : undefined}>
            <Settings size={18} />
            Settings
          </Link>
        </nav>

        <div className="sidebar-footer">
          <Link href="/settings" className="profile-chip">
            <span className="avatar" aria-hidden="true">{initials(user?.name)}</span>
            <span className="profile-chip-text">
              <strong>{user?.name || 'Your profile'}</strong>
              <span>{roleLabel(user?.role)}</span>
            </span>
          </Link>
          <button type="button" className="nav-link" onClick={handleSignOut}>
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </aside>

      <header className="topbar">
        <Link href="/" aria-label="MyReport home">
          <Logo />
        </Link>
        <div className="topbar-actions">
          {wrapSeason() && (
            <Link href="/wrap" className="icon-btn" aria-label={`Your ${wrapYear()} Wrapped`}>
              <Disc3 size={20} />
            </Link>
          )}
          <Link href="/settings" className="icon-btn" aria-label="Settings" aria-current={pathname.startsWith('/settings') ? 'page' : undefined}>
            <span className="avatar" style={{ width: 32, height: 32, fontSize: '0.75rem' }} aria-hidden="true">{initials(user?.name)}</span>
          </Link>
        </div>
      </header>

      <main className="main" id="main">{children}</main>

      <nav className="tabbar" aria-label="Main navigation">
        {NAV.slice(0, 2).map(item => (
          <TabLink key={item.href} item={item} active={item.match(pathname)} />
        ))}
        <Link href="/new-report" className="tab tab-log" aria-current={logActive ? 'page' : undefined}>
          <span className="tab-log-icon">
            <Plus size={20} strokeWidth={2.5} />
          </span>
          Log
        </Link>
        {[NAV[3], NAV[2]].map(item => (
          <TabLink key={item.href} item={item} active={item.match(pathname)} />
        ))}
      </nav>
    </div>
  );
}

function TabLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link href={item.href} className="tab" aria-current={active ? 'page' : undefined}>
      <item.icon size={21} strokeWidth={1.75} />
      {item.short}
    </Link>
  );
}

export function ScreenLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="screen-loader" role="status">
      <LogoMark size={44} />
      <span className="spinner" />
      <span className="visually-hidden">{label}</span>
    </div>
  );
}
