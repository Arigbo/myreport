'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { BookOpen, ChevronRight, MessageSquare, Phone, Search, Trash2, User, UserPlus } from 'lucide-react';
import LayoutWrapper from '@/components/LayoutWrapper';
import StudentFormModal from '@/components/StudentFormModal';
import { useApp } from '@/context/AppContext';
import { formatRange, latestSession } from '@/lib/study';
import { currentMonthStr, formatDate } from '@/lib/dates';
import { deleteImpact } from '@/lib/students';

export default function StudentsPage() {
  const { bibleStudents, studentsLoaded, addBibleStudent, deleteBibleStudent, reports, isMonthLocked } = useApp();
  const [isAdding, setIsAdding] = useState(false);
  const [search, setSearch] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const month = currentMonthStr();
  const filtered = useMemo(
    () => bibleStudents.filter(s => s.name.toLowerCase().includes(search.trim().toLowerCase())),
    [bibleStudents, search],
  );
  const studiedThisMonth = bibleStudents.filter(s => s.sessions?.some(x => x.date.startsWith(month))).length;
  const toDelete = bibleStudents.find(s => s.id === deleteConfirmId);

  return (
    <LayoutWrapper>
      <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
        <header style={{ marginBottom: '32px', display: 'flex', flexWrap: 'wrap', gap: '16px', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: '1.75rem' }}>Bible Students</h2>
            <p style={{ color: 'var(--text-muted)' }}>
              {bibleStudents.length
                ? `${bibleStudents.length} student${bibleStudents.length === 1 ? '' : 's'} · ${studiedThisMonth} studied with this month`
                : 'Keep track of your studies: what you studied and where you stopped.'}
            </p>
          </div>
          <button onClick={() => setIsAdding(true)} className="btn btn-primary">
            <UserPlus size={18} /> Add student
          </button>
        </header>

        <div className="glass card" style={{ padding: '24px' }}>
          {bibleStudents.length > 3 && (
            <div style={{ position: 'relative', marginBottom: '20px' }}>
              <Search size={18} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input type="search" placeholder="Search students…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: '48px' }} />
            </div>
          )}

          {!studentsLoaded ? (
            <p className="empty-state">Loading students…</p>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <p style={{ marginBottom: bibleStudents.length ? 0 : 16 }}>
                {bibleStudents.length ? 'No students match your search.' : 'No Bible students yet.'}
              </p>
              {!bibleStudents.length && (
                <button className="btn btn-outline" onClick={() => setIsAdding(true)}>
                  <UserPlus size={18} /> Add your first student
                </button>
              )}
            </div>
          ) : (
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {filtered.map(student => {
                const latest = latestSession(student);
                return (
                  <li key={student.id} className="student-row">
                    <Link href={`/students/view?id=${encodeURIComponent(student.id)}`} className="student-row-link">
                      <span className="student-avatar">
                        <User size={24} strokeWidth={1.75} />
                      </span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: 'block', fontSize: '1.125rem', fontWeight: 600, overflowWrap: 'anywhere' }}>{student.name}</span>
                        {latest ? (
                          <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: 2 }}>
                            <BookOpen size={14} color="var(--primary)" style={{ flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {latest.materialTitle}, {formatRange(latest)} · {formatDate(latest.date, false)}
                            </span>
                          </span>
                        ) : (
                          <span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: 2 }}>No studies recorded yet</span>
                        )}
                        {student.phoneNumber && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: '0.8125rem', marginTop: 2 }}>
                            {student.isWhatsApp ? <MessageSquare size={13} color="#25D366" /> : <Phone size={13} />}
                            {student.phoneNumber}
                          </span>
                        )}
                      </span>
                      <span className="chip-row hide-mobile" style={{ maxWidth: 260, justifyContent: 'flex-end' }}>
                        {(student.meetingDays || []).map(day => (
                          <span key={day} className="chip soft" style={{ padding: '3px 10px', fontSize: '0.75rem' }}>
                            {day === 'Custom' ? 'Flexible' : day.slice(0, 3)}
                          </span>
                        ))}
                      </span>
                      <ChevronRight size={18} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                    </Link>
                    <button type="button" className="icon-btn danger" onClick={() => setDeleteConfirmId(student.id)} aria-label={`Remove ${student.name}`}>
                      <Trash2 size={18} />
                    </button>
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
            }}
          />
        )}

        {toDelete && (
          <div className="modal-backdrop animate-fade" role="alertdialog" aria-modal="true">
            <div className="glass card modal" style={{ maxWidth: 400, textAlign: 'center' }}>
              <div style={{ width: 56, height: 56, borderRadius: '50%', backgroundColor: '#fee2e2', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 18px' }}>
                <Trash2 size={26} />
              </div>
              <h3 style={{ marginBottom: 10 }}>Remove {toDelete.name}?</h3>
              <p style={{ color: 'var(--text-muted)', marginBottom: deleteImpact(toDelete.id, reports, isMonthLocked) ? 12 : 24 }}>
                Their details and study history will be deleted. This can&apos;t be undone.
              </p>
              {deleteImpact(toDelete.id, reports, isMonthLocked) && (
                <div className="notice warn" style={{ marginBottom: 20, textAlign: 'left' }}>{deleteImpact(toDelete.id, reports, isMonthLocked)}</div>
              )}
              <div style={{ display: 'flex', gap: 12 }}>
                <button onClick={() => setDeleteConfirmId(null)} className="btn btn-outline" style={{ flex: 1 }}>Cancel</button>
                <button
                  onClick={() => {
                    deleteBibleStudent(toDelete.id);
                    setDeleteConfirmId(null);
                  }}
                  className="btn btn-primary"
                  style={{ flex: 1, backgroundColor: '#ef4444' }}
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </LayoutWrapper>
  );
}
