'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Compass } from 'lucide-react';
import { LogoMark } from '@/components/brand/Logo';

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
    <main className="screen-loader" style={{ padding: 24 }}>
      <div className="card card-pad-lg center fade-in" style={{ maxWidth: 420, width: '100%' }}>
        <div className="row" style={{ justifyContent: 'center', marginBottom: 20 }}>
          <LogoMark size={44} />
        </div>
        <div className="empty-icon">
          <Compass size={26} />
        </div>
        <h1 className="empty-title" style={{ fontSize: '1.375rem' }}>Page not found</h1>
        <p className="empty-text">That page doesn&apos;t exist, or it has moved.</p>
        <Link href="/" className="btn btn-primary">
          Go to dashboard
        </Link>
      </div>
    </main>
  );
}
