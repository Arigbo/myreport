'use client';

import React from 'react';
import Link from 'next/link';

/**
 * On phones and tablets the "People" tab covers both return visits and Bible students; this switches between
 * them. (The sidebar lists both, so it's hidden on large screens.)
 */
export default function PeopleSwitch({ current, overdue = 0 }: { current: 'return-visits' | 'students'; overdue?: number }) {
  return (
    <nav className="segmented people-switch" aria-label="People">
      <Link href="/return-visits" aria-current={current === 'return-visits' ? 'page' : undefined}>
        Return visits
        {overdue > 0 && <span className="count-badge" aria-label={`${overdue} overdue`}>{overdue}</span>}
      </Link>
      <Link href="/students" aria-current={current === 'students' ? 'page' : undefined}>
        Bible students
      </Link>
    </nav>
  );
}
