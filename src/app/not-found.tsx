'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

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

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: '#f9fafb' }}>
      {redirecting ? null : (
        <div className="glass card" style={{ maxWidth: 420, textAlign: 'center', padding: 40 }}>
          <h2 style={{ marginBottom: 8 }}>Page not found</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>That page doesn&apos;t exist, or it has moved.</p>
          <Link href="/" className="btn btn-primary">Go to dashboard</Link>
        </div>
      )}
    </div>
  );
}
