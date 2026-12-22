'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, MessageCircle, Phone, Search, UserPlus } from 'lucide-react';
import AppShell, { initials } from '@/components/shell/AppShell';
import PeopleSwitch from '@/components/shell/PeopleSwitch';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState, { SkeletonList } from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import StudentFormModal from '@/components/StudentFormModal';
import { useApp } from '@/context/AppContext';
import { formatRange, latestSession } from '@/lib/study';
import { currentMonthStr, formatDate, todayStr } from '@/lib/dates';
import { activeReturnVisits, dueStatus } from '@/lib/returnVisits';

type Sort = 'recent' | 'name';

function Students() {
  const { bibleStudents, studentsLoaded, addBibleStudent, returnVisits } = useApp();
  const overdue = activeReturnVisits(returnVisits).filter(rv => dueStatus(rv).kind === 'overdue').length;
  const toast = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>('recent');

  const month = currentMonthStr();
  const today = todayStr();

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bibleStudents
      .filter(s => s.name.toLowerCase().includes(q))
      .map(s => ({ s, latest: latestSession(s) }))
      .sort((a, b) =>
        sort === 'name'
          ? a.s.name.localeCompare(b.s.name)
          : (b.latest?.date || '').localeCompare(a.latest?.date || '') || a.s.name.localeCompare(b.s.name),
      );
  }, [bibleStudents, search, sort]);

  const studiedThisMonth = bibleStudents.filter(s => s.sessions?.some(x => x.date.startsWith(month))).length;
  const totalStudies = bibleStudents.reduce((n, s) => n + (s.sessions?.length || 0), 0);

  return (
    <div className="page" style={{ maxWidth: 960 }}>
      <PeopleSwitch current="students" overdue={overdue} />
      <PageHeader
        title="Bible students"
        subtitle="What you studied with each student, and where to pick up next time."
        actions={
          <button type="button" onClick={() => setIsAdding(true)} className="btn btn-primary">
            <UserPlus size={18} /> Add student
          </button>
        }
      />

      {bibleStudents.length > 0 && (
        <div className="stat-grid mb-3" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <div className="stat">
            <span className="stat-label">Students</span>
            <div className="stat-value">{bibleStudents.length}</div>
          </div>
          <div className="stat">
            <span className="stat-label">Studied this month</span>
            <div className="stat-value">{studiedThisMonth}</div>
          </div>
          <div className="stat">
            <span className="stat-label">Studies recorded</span>
            <div className="stat-value">{totalStudies}</div>
          </div>
        </div>
      )}

      {bibleStudents.length > 3 && (
        <div className="row row-wrap mb-2" style={{ gap: 10 }}>
          <div className="input-wrap grow" style={{ flexBasis: 220 }}>
            <Search size={18} />
            <input type="search" placeholder="Search students" aria-label="Search students" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div className="segmented" role="radiogroup" aria-label="Sort students">
            <button type="button" role="radio" aria-checked={sort === 'recent'} onClick={() => setSort('recent')}>Recent</button>
            <button type="button" role="radio" aria-checked={sort === 'name'} onClick={() => setSort('name')}>A–Z</button>
          </div>
        </div>
      )}

      <div className="card card-flush">
        {!studentsLoaded ? (
          <SkeletonList rows={4} height={60} />
        ) : rows.length === 0 ? (
          bibleStudents.length ? (
            <EmptyState title="No matches">
              No student&apos;s name contains “{search.trim()}”.
            </EmptyState>
          ) : (
            <EmptyState
              title="No Bible students yet"
              action={
                <button type="button" className="btn btn-primary" onClick={() => setIsAdding(true)}>
                  <UserPlus size={18} /> Add your first student
                </button>
              }
            >
              Add the people you study with. Each time you study, record where you stopped so you know where to start next time.
            </EmptyState>
          )
        ) : (
          <ul className="list">
            {rows.map(({ s: student, latest }) => {
              const days = (student.meetingDays || []).map(d => (d === 'Custom' ? 'Flexible' : d));
              const studiedToday = latest?.date === today;
              return (
                <li key={student.id}>
                  <Link href={`/students/view?id=${encodeURIComponent(student.id)}`} className="list-item">
                    <span className="avatar avatar-soft" aria-hidden="true">{initials(student.name)}</span>
                    <span className="list-item-body">
                      <span className="list-item-title" style={{ display: 'block', overflowWrap: 'anywhere' }}>
                        {student.name}
                        {studiedToday && <span className="tag" style={{ marginLeft: 8 }}>Today</span>}
                      </span>
                      <span className="list-item-meta truncate" style={{ display: 'block' }}>
                        {latest
                          ? `${latest.materialTitle}, ${formatRange(latest)} · ${formatDate(latest.date, false).replace(/^\w+, /, '')}`
                          : 'No studies recorded yet'}
                      </span>
                      {(student.phoneNumber || days.length > 0) && (
                        <span className="row text-xs muted mt-1" style={{ gap: 10, flexWrap: 'wrap' }}>
                          {student.phoneNumber && (
                            <span className="row" style={{ gap: 4 }}>
                              {student.isWhatsApp ? <MessageCircle size={13} color="var(--whatsapp)" /> : <Phone size={13} />}
                              {student.phoneNumber}
                            </span>
                          )}
                          {days.length > 0 && <span>{days.map(d => (d === 'Flexible' ? d : d.slice(0, 3))).join(' · ')}</span>}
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

      {isAdding && (
        <StudentFormModal
          onCancel={() => setIsAdding(false)}
          onSave={async fields => {
            await addBibleStudent(fields);
            setIsAdding(false);
            toast(`${fields.name} added`);
          }}
        />
      )}
    </div>
  );
}

export default function StudentsPage() {
  return (
    <AppShell>
      <Students />
    </AppShell>
  );
}
