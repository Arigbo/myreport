import React from 'react';
import type { DueStatus as Due } from '@/lib/returnVisits';

const TONE: Record<Due['kind'], string> = {
  overdue: 'status-danger',
  today: 'status-warn',
  soon: 'status-warn',
  later: '',
};

/** "Overdue by 3 days" in red, "Due today" in amber, later dates quietly. */
export default function DueStatus({ status, className = '' }: { status: Due; className?: string }) {
  return <span className={`status ${TONE[status.kind]} ${className}`}>{status.text}</span>;
}
