'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';

/**
 * Shown for any unknown address. Student pages used to live at /students/<id>; they now live at
 * /students/view?id=<id>, so old links and bookmarks are sent on to the new address.
 */
export default function NotFound() {
  const [redirecting, setRedirecting] = useState(true);

  useEffect(() => {
    const match = window.location.pathname.match(/^\/students\/([^/]+)\/?$/);
    if (match && match[1] !== 'view') {
      window.location.replace(`/students/view?id=${match[1]}`);
      return;
    }
    setRedirecting(false);
  }, []);

  if (redirecting) return <div className="screen-loader" />;

  return (
    <main className="screen-loader" style={{ padding: 24, alignItems: 'stretch' }}>
      <div className="fade-in" style={{ maxWidth: 440, width: '100%', margin: '0 auto' }}>
        <Logo />
        <p className="kicker kicker-accent" style={{ marginTop: 48 }}>Error 404</p>
        <h1 className="page-title" style={{ marginTop: 10 }}>
          Page <em>not found.</em>
        </h1>
        <p className="page-subtitle">That page doesn&apos;t exist, or it has moved.</p>
        <Link href="/" className="btn btn-primary mt-3">
          Go to dashboard
        </Link>
      </div>
    </main>
  );
}
