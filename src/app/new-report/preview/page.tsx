'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowLeft, Check, CheckCircle2, Copy, FileDown, Lock, Mail, MessageSquare, Pencil, Send } from 'lucide-react';
import LayoutWrapper from '@/components/LayoutWrapper';
import { useApp } from '@/context/AppContext';
import type { MonthTotals, SentVia } from '@/lib/types';
import { emptyTotals, isPioneerRole, logsForMonth, summarizeMonth } from '@/lib/reportTotals';
import { buildReportText, copyText, downloadReportPdf, mailtoLink, reportRows, reportSubject, whatsappLink } from '@/lib/reportShare';
import { currentMonthStr, monthLabel } from '@/lib/dates';

const VIA_LABEL: Record<SentVia, string> = {
  email: 'by email',
  whatsapp: 'on WhatsApp',
  copy: 'by message',
  pdf: 'as a PDF',
  manual: '',
  auto: '',
};

function PreviewContent() {
  const { user, reports, sentReports, reportsLoaded, updateUser, markMonthSent } = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const month = params.get('month') || '';
  /** Totals typed in for a past month that has no daily logs. */
  const typedTotals = params.has('attendanceCount');

  const summary = useMemo(() => summarizeMonth(month, reports, sentReports), [month, reports, sentReports]);
  const totals: MonthTotals = useMemo(() => {
    if (!typedTotals || summary.source === 'sent') return summary.totals;
    const attendanceCount = Number(params.get('attendanceCount')) || 0;
    return {
      ...emptyTotals(),
      attendanceCount,
      attendance: attendanceCount > 0,
      hours: Number(params.get('hours')) || 0,
      returnVisits: Number(params.get('rvs')) || 0,
      bibleStudies: Number(params.get('studies')) || 0,
      publications: Number(params.get('pubs')) || 0,
    };
  }, [typedTotals, summary, params]);

  const [comments, setComments] = useState('');
  const [usedVia, setUsedVia] = useState<SentVia | null>(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [editingOverseer, setEditingOverseer] = useState(false);

  if (!/^\d{4}-\d{2}$/.test(month)) {
    return (
      <div className="glass card empty-state" style={{ maxWidth: 560, margin: '40px auto' }}>
        <AlertCircle size={40} color="#dc2626" style={{ marginBottom: 12 }} />
        <p style={{ marginBottom: 20 }}>Choose a month to send from the Field Service Report page.</p>
        <Link href="/field-service-report" className="btn btn-primary">Go to reports</Link>
      </div>
    );
  }

  if (!reportsLoaded) return <div className="empty-state">Loading your report…</div>;

  const isSent = !!summary.sent;
  const isCurrent = month === currentMonthStr();
  const hasData = typedTotals || summary.source !== 'none';
  const info = { name: user?.name || '', role: user?.role, month, totals, comments };
  const text = buildReportText(info);
  const subject = reportSubject(info);
  const overseerName = user?.overseerName?.trim();

  const handleCopy = async () => {
    if (await copyText(text)) {
      setCopied(true);
      setUsedVia('copy');
      window.setTimeout(() => setCopied(false), 2500);
    } else {
      setError("Couldn't copy. Select the text in the preview and copy it yourself.");
    }
  };

  const handlePdf = async () => {
    try {
      await downloadReportPdf({ ...info, logs: logsForMonth(reports, month), status: isSent ? 'Sent' : undefined });
      setUsedVia('pdf');
    } catch (err) {
      setError(`Couldn't create the PDF: ${(err as Error).message}`);
    }
  };

  const handleMarkSent = async () => {
    setSaving(true);
    setError('');
    try {
      await markMonthSent(month, totals, usedVia || 'manual');
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  if (done) {
    return (
      <div style={{ maxWidth: 580, margin: '0 auto' }}>
        <div className="glass card animate-fade" style={{ padding: '48px 32px', textAlign: 'center' }}>
          <div style={{ width: 76, height: 76, borderRadius: '50%', backgroundColor: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 22px' }}>
            <CheckCircle2 size={38} />
          </div>
          <h3 style={{ marginBottom: 12, fontSize: '1.5rem', color: '#065f46' }}>{monthLabel(month)} marked as sent</h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: 28, lineHeight: 1.6 }}>
            The month is now locked so its numbers stay as you sent them. If you need to fix something, you can reopen it from the Field Service Report page.
          </p>
          <Link href={`/field-service-report?month=${month}`} className="btn btn-primary">View report</Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <header style={{ marginBottom: 24 }}>
        <button onClick={() => router.back()} style={{ background: 'none', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.875rem', marginBottom: 14 }}>
          <ArrowLeft size={16} /> Back
        </button>
        <h2 style={{ fontSize: '2rem' }}>{isSent ? 'Sent report' : 'Send your report'}</h2>
        <p style={{ color: 'var(--text-muted)' }}>
          {monthLabel(month)}
          {summary.source === 'logs' && !typedTotals && ` · from ${summary.logCount} daily log${summary.logCount === 1 ? '' : 's'}`}
        </p>
      </header>

      {error && (
        <div className="notice error animate-fade" style={{ marginBottom: 20 }}>
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} /> <span>{error}</span>
        </div>
      )}

      {isSent && (
        <div className="notice success" style={{ marginBottom: 20 }}>
          <Lock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            You marked this report as sent{summary.sent?.sentVia && VIA_LABEL[summary.sent.sentVia] ? ` ${VIA_LABEL[summary.sent.sentVia]}` : ''}. You can still share it again below.
          </span>
        </div>
      )}

      {isCurrent && !isSent && (
        <div className="notice warn" style={{ marginBottom: 20 }}>
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{monthLabel(month)} isn&apos;t over yet. Usually you send a report once the month has ended.</span>
        </div>
      )}

      {!hasData ? (
        <div className="glass card empty-state">
          <p style={{ marginBottom: 20 }}>Nothing is logged for {monthLabel(month)} yet.</p>
          <Link href="/new-report" className="btn btn-primary">Log activity</Link>
        </div>
      ) : (
        <>
          {/* Report card */}
          <section className="glass card" style={{ padding: 28, marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, marginBottom: 16 }}>
              <h3 style={{ fontSize: '1.0625rem' }}>{user?.name || 'Your report'}</h3>
              <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>{isPioneerRole(user?.role) ? 'Pioneer' : 'Publisher'}</span>
            </div>
            <dl style={{ display: 'grid', gridTemplateColumns: '1fr auto', rowGap: 10, columnGap: 16 }}>
              {reportRows({ role: user?.role, totals }).map(([label, value]) => (
                <React.Fragment key={label}>
                  <dt style={{ color: 'var(--text-muted)' }}>{label}</dt>
                  <dd style={{ fontWeight: 700, textAlign: 'right' }}>{value}</dd>
                </React.Fragment>
              ))}
            </dl>
            {!isSent && (
              <div className="form-group" style={{ marginTop: 20, marginBottom: 0 }}>
                <label htmlFor="report-comments">Comments (optional)</label>
                <textarea id="report-comments" rows={2} value={comments} onChange={e => setComments(e.target.value)} placeholder="Anything your overseer should know" />
              </div>
            )}
          </section>

          {/* Overseer */}
          <OverseerCard
            editing={editingOverseer}
            setEditing={setEditingOverseer}
            name={user?.overseerName || ''}
            email={user?.overseerEmail || ''}
            phone={user?.overseerPhone || ''}
            onSave={changes => updateUser(changes)}
          />

          {/* Send options */}
          <section className="glass card" style={{ padding: 24, marginBottom: 20 }}>
            <h4 style={{ marginBottom: 4 }}>Send it{overseerName ? ` to ${overseerName}` : ''}</h4>
            <p className="field-hint" style={{ marginTop: 0, marginBottom: 16 }}>Opens your own email or WhatsApp with the report filled in, so there&apos;s nothing to pay for.</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
              <a
                href={mailtoLink(user?.overseerEmail || '', subject, text)}
                onClick={() => setUsedVia('email')}
                className="btn btn-primary"
              >
                <Mail size={18} /> Email
              </a>
              <a
                href={whatsappLink(text, user?.overseerPhone)}
                target="_blank"
                rel="noreferrer"
                onClick={() => setUsedVia('whatsapp')}
                className="btn"
                style={{ background: '#25D366', color: 'white' }}
              >
                <MessageSquare size={18} /> WhatsApp
              </a>
              <button type="button" onClick={handleCopy} className="btn btn-ghost">
                {copied ? <Check size={18} /> : <Copy size={18} />} {copied ? 'Copied' : 'Copy text'}
              </button>
              <button type="button" onClick={handlePdf} className="btn btn-ghost">
                <FileDown size={18} /> PDF
              </button>
            </div>
            <details style={{ marginTop: 16 }}>
              <summary style={{ cursor: 'pointer', fontSize: '0.875rem', color: 'var(--text-muted)' }}>Preview the message</summary>
              <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '0.875rem', background: 'var(--secondary)', padding: 16, borderRadius: 12, marginTop: 10 }}>{text}</pre>
            </details>
          </section>

          {!isSent && (
            <section className="glass card" style={{ padding: 24, borderColor: usedVia ? 'var(--primary)' : undefined }}>
              <h4 style={{ marginBottom: 4 }}>{usedVia ? 'Did it go through?' : 'Already sent it?'}</h4>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: 16, lineHeight: 1.5 }}>
                Mark the report as sent once your overseer has it. The month will be locked so its numbers stay as you sent them (you can reopen it later if needed).
              </p>
              <button type="button" onClick={handleMarkSent} disabled={saving} className="btn btn-primary" style={{ width: '100%' }}>
                <Send size={18} /> {saving ? 'Saving…' : 'Mark as sent'}
              </button>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function OverseerCard({ editing, setEditing, name, email, phone, onSave }: {
  editing: boolean;
  setEditing: (v: boolean) => void;
  name: string;
  email: string;
  phone: string;
  onSave: (changes: { overseerName: string; overseerEmail: string; overseerPhone: string }) => Promise<void>;
}) {
  const [form, setForm] = useState({ overseerName: name, overseerEmail: email, overseerPhone: phone });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!editing) {
    return (
      <section className="glass card" style={{ padding: '18px 24px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Group overseer</p>
          {name || email || phone ? (
            <p style={{ overflowWrap: 'anywhere' }}>
              <strong>{name || 'Overseer'}</strong>
              <span style={{ color: 'var(--text-muted)' }}>{[email, phone].filter(Boolean).map(v => ` · ${v}`).join('')}</span>
            </p>
          ) : (
            <p style={{ color: 'var(--text-muted)' }}>Add their email or WhatsApp number to send in one tap.</p>
          )}
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            setForm({ overseerName: name, overseerEmail: email, overseerPhone: phone });
            setEditing(true);
          }}
        >
          <Pencil size={15} /> {name || email || phone ? 'Edit' : 'Add'}
        </button>
      </section>
    );
  }

  return (
    <form
      className="glass card"
      style={{ padding: 24, marginBottom: 20 }}
      onSubmit={async e => {
        e.preventDefault();
        if (form.overseerEmail && !/^\S+@\S+\.\S+$/.test(form.overseerEmail.trim())) return setError('That email address doesn’t look right.');
        setBusy(true);
        setError('');
        try {
          await onSave({
            overseerName: form.overseerName.trim(),
            overseerEmail: form.overseerEmail.trim(),
            overseerPhone: form.overseerPhone.trim(),
          });
          setEditing(false);
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h4 style={{ marginBottom: 14 }}>Group overseer</h4>
      <div className="form-group">
        <label htmlFor="ov-name">Name</label>
        <input id="ov-name" value={form.overseerName} onChange={e => setForm({ ...form, overseerName: e.target.value })} placeholder="Brother…" />
      </div>
      <div className="form-group">
        <label htmlFor="ov-email">Email</label>
        <input id="ov-email" type="email" value={form.overseerEmail} onChange={e => setForm({ ...form, overseerEmail: e.target.value })} placeholder="overseer@example.com" />
      </div>
      <div className="form-group">
        <label htmlFor="ov-phone">WhatsApp number</label>
        <input id="ov-phone" type="tel" value={form.overseerPhone} onChange={e => setForm({ ...form, overseerPhone: e.target.value })} placeholder="+234 801 234 5678" />
        <p className="field-hint">Include the country code so WhatsApp opens the right chat.</p>
      </div>
      {error && <p className="field-error">{error}</p>}
      <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
        <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setEditing(false)}>Cancel</button>
        <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  );
}

export default function PreviewPage() {
  return (
    <LayoutWrapper>
      <Suspense fallback={<div className="empty-state">Loading…</div>}>
        <PreviewContent />
      </Suspense>
    </LayoutWrapper>
  );
}
