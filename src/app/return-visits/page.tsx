'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, MapPin, Search, UserPlus } from 'lucide-react';
import AppShell, { initials } from '@/components/shell/AppShell';
import PeopleSwitch from '@/components/shell/PeopleSwitch';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState, { SkeletonList } from '@/components/ui/EmptyState';
import Notice from '@/components/ui/Notice';
import { useToast } from '@/components/ui/Toast';
import ReturnVisitFormModal from '@/components/ReturnVisitFormModal';
import DueStatus from '@/components/DueStatus';
import { useApp } from '@/context/AppContext';
import { activeReturnVisits, byUrgency, dueStatus, lastSeen, periodLabel } from '@/lib/returnVisits';
import { currentMonthStr, formatDate } from '@/lib/dates';

function ReturnVisits() {
  const { returnVisits, returnVisitsLoaded, addReturnVisit, bibleStudents } = useApp();
  const toast = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const [search, setSearch] = useState('');

  const month = currentMonthStr();
  const active = useMemo(() => activeReturnVisits(returnVisits).sort(byUrgency), [returnVisits]);
  const converted = useMemo(
    () => returnVisits.filter(rv => rv.studentId && bibleStudents.some(s => s.id === rv.studentId)).sort((a, b) => a.name.localeCompare(b.name)),
    [returnVisits, bibleStudents],
  );
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return active.filter(rv => rv.name.toLowerCase().includes(q) || (rv.address || '').toLowerCase().includes(q));
  }, [active, search]);

  const overdue = active.filter(rv => dueStatus(rv).kind === 'overdue').length;
  const visitsThisMonth = active.reduce((n, rv) => n + (rv.visits || []).filter(v => v.date.startsWith(month)).length, 0);

  return (
    <div className="page" style={{ maxWidth: 960 }}>
      <PeopleSwitch current="return-visits" overdue={overdue} />
      <PageHeader
        title="Return visits"
        subtitle="The people you're calling back on, and when each visit is due."
        actions={
          <button type="button" onClick={() => setIsAdding(true)} className="btn btn-primary">
            <UserPlus size={18} /> Add return visit
          </button>
        }
      />

      {overdue > 0 && (
        <Notice tone="error" className="mb-3" title={`${overdue} ${overdue === 1 ? 'visit is' : 'visits are'} overdue`}>
          Go back soon, or open {overdue === 1 ? 'it' : 'one'} to change how often you visit.
        </Notice>
      )}

      {active.length > 0 && (
        <div className="stat-grid mb-3" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <div className="stat">
            <span className="stat-label">Return visits</span>
            <div className="stat-value">{active.length}</div>
          </div>
          <div className="stat">
            <span className="stat-label">Overdue</span>
            <div className="stat-value" style={overdue ? { color: 'var(--danger-text)' } : undefined}>{overdue}</div>
          </div>
          <div className="stat">
            <span className="stat-label">Visits this month</span>
            <div className="stat-value">{visitsThisMonth}</div>
          </div>
        </div>
      )}

      {active.length > 5 && (
        <div className="input-wrap mb-2">
          <Search size={18} />
          <input type="search" placeholder="Search by name or address" aria-label="Search return visits" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      )}

      <div className="card card-flush">
        {!returnVisitsLoaded ? (
          <SkeletonList rows={4} height={60} />
        ) : rows.length === 0 ? (
          active.length ? (
            <EmptyState title="No matches">No return visit matches “{search.trim()}”.</EmptyState>
          ) : (
            <EmptyState
              title="No return visits yet"
              action={
                <button type="button" className="btn btn-primary" onClick={() => setIsAdding(true)}>
                  <UserPlus size={18} /> Add your first return visit
                </button>
              }
            >
              Add someone you&apos;ve met and want to visit again, and how often to go back. You&apos;ll see when each visit is due, and which are overdue.
            </EmptyState>
          )
        ) : (
          <ul className="list">
            {rows.map(rv => {
              const status = dueStatus(rv);
              const seen = lastSeen(rv);
              const visited = (rv.visits || []).length > 0;
              return (
                <li key={rv.id}>
                  <Link href={`/return-visits/view?id=${encodeURIComponent(rv.id)}`} className={`list-item${status.kind === 'overdue' ? ' list-item-alert' : ''}`}>
                    <span className="avatar avatar-soft" aria-hidden="true">{initials(rv.name)}</span>
                    <span className="list-item-body">
                      <span className="list-item-title" style={{ display: 'block' }}>{rv.name}</span>
                      <DueStatus status={status} className="mt-1" />
                      <span className="list-item-meta truncate" style={{ display: 'block' }}>
                        {visited ? 'Last visit' : 'Met'} {formatDate(seen, false).replace(/^\w+, /, '')} · {periodLabel(rv.intervalDays)}
                      </span>
                      {rv.address && (
                        <span className="row text-xs muted mt-1" style={{ gap: 4 }}>
                          <MapPin size={13} style={{ flexShrink: 0 }} />
                          <span className="truncate">{rv.address}</span>
                        </span>
                      )}
                    </span>
                    <ChevronRight size={18} className="muted" style={{ flexShrink: 0 }} />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {converted.length > 0 && (
        <section className="mt-4" aria-labelledby="converted-heading">
          <h2 id="converted-heading" className="section-title">
            Now Bible students
            <span className="muted text-sm" style={{ fontWeight: 500 }}>{converted.length}</span>
          </h2>
          <div className="card card-flush">
            <ul className="list">
              {converted.map(rv => (
                <li key={rv.id}>
                  <Link href={`/students/view?id=${encodeURIComponent(rv.studentId!)}`} className="list-item">
                    <span className="avatar" aria-hidden="true">{initials(rv.name)}</span>
                    <span className="list-item-body">
                      <span className="list-item-title" style={{ display: 'block' }}>{rv.name}</span>
                      <span className="list-item-meta">
                        Return visit from {formatDate(rv.metOn, false).replace(/^\w+, /, '')} · {(rv.visits || []).length}{' '}
                        {(rv.visits || []).length === 1 ? 'visit' : 'visits'}
                      </span>
                    </span>
                    <ChevronRight size={18} className="muted" style={{ flexShrink: 0 }} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {isAdding && (
        <ReturnVisitFormModal
          onCancel={() => setIsAdding(false)}
          onSave={async fields => {
            await addReturnVisit(fields);
            setIsAdding(false);
            toast(`${fields.name} added`);
          }}
        />
      )}
    </div>
  );
}

export default function ReturnVisitsPage() {
  return (
    <AppShell>
      <ReturnVisits />
    </AppShell>
  );
}
