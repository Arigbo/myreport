'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Check, CheckCircle2, Copy, FileDown, Lock, Mail, MessageCircle, Pencil, Send, UserCheck } from 'lucide-react';
import AppShell, { ScreenLoader } from '@/components/shell/AppShell';
import PageHeader from '@/components/ui/PageHeader';
import Notice from '@/components/ui/Notice';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { useApp } from '@/context/AppContext';
import type { MonthTotals, SentVia } from '@/lib/types';
import { emptyTotals, logsForMonth, summarizeMonth } from '@/lib/reportTotals';
import { buildReportText, copyText, downloadReportPdf, mailtoLink, reportRows, reportSubject, roleLabel, whatsappLink } from '@/lib/reportShare';
import { currentMonthStr, monthLabel } from '@/lib/dates';
import { isEmail } from '@/lib/validation';

const VIA_LABEL: Record<SentVia, string> = { email: 'by email', whatsapp: 'on WhatsApp', copy: 'by message', pdf: 'as a PDF', manual: '', auto: '' };

function PreviewContent() {
  const { user, reports, sentReports, reportsLoaded, updateUser, markMonthSent } = useApp();
  const router = useRouter();
  const toast = useToast();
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
  const [editingOverseer, setEditingOverseer] = useState(false);

  if (!/^\d{4}-\d{2}$/.test(month)) {
    return (
      <div className="page page-narrow">
        <div className="card">
          <EmptyState icon={<Send size={26} />} title="Choose a month to send" action={<Link href="/field-service-report" className="btn btn-primary">Go to reports</Link>}>
            Open a month on the report page, then choose “Review &amp; send”.
          </EmptyState>
        </div>
      </div>
    );
  }

  if (!reportsLoaded) return <ScreenLoader />;

  const isSent = !!summary.sent;
  const isCurrent = month === currentMonthStr();
  const hasData = typedTotals || summary.source !== 'none';
  const info = { name: user?.name || '', role: user?.role, month, totals, comments };
  const text = buildReportText(info);
  const subject = reportSubject(info);
  const overseerName = user?.overseerName?.trim();
  const hasEmail = !!user?.overseerEmail;
  const hasPhone = !!user?.overseerPhone;

  const handleCopy = async () => {
    if (await copyText(text)) {
      setCopied(true);
      setUsedVia('copy');
      toast('Report copied. Paste it into a message.');
      window.setTimeout(() => setCopied(false), 2500);
    } else {
      setError("Couldn't copy. Open “Preview the message”, select the text and copy it yourself.");
    }
  };

  const handlePdf = async () => {
    try {
      await downloadReportPdf({ ...info, logs: typedTotals ? [] : logsForMonth(reports, month), status: isSent ? 'Sent' : undefined });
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
      toast(`${monthLabel(month)} marked as sent`);
      router.push(`/field-service-report?month=${month}`);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  return (
    <div className="page" style={{ maxWidth: 960 }}>
      <PageHeader
        back={{ onClick: () => router.back(), label: 'Back' }}
        eyebrow={monthLabel(month)}
        title={isSent ? 'Sent report' : 'Send your report'}
        subtitle={
          summary.source === 'logs' && !typedTotals
            ? `Added up from ${summary.logCount} daily log${summary.logCount === 1 ? '' : 's'}.`
            : typedTotals
              ? 'From the totals you entered.'
              : undefined
        }
      />

      {error && <Notice tone="error" className="mb-2">{error}</Notice>}

      {!hasData ? (
        <div className="card">
          <EmptyState
            icon={<Send size={26} />}
            title={`Nothing logged for ${monthLabel(month)}`}
            action={<Link href={isCurrent ? '/new-report' : `/new-report?month=${month}`} className="btn btn-primary">Log activity</Link>}
          >
            Add your activity first, then come back to send it.
          </EmptyState>
        </div>
      ) : (
        <div className="split">
          {/* The report */}
          <div className="stack">
            {isSent && (
              <Notice tone="success" icon={<Lock size={18} />}>
                You marked this report as sent{summary.sent?.sentVia && VIA_LABEL[summary.sent.sentVia] ? ` ${VIA_LABEL[summary.sent.sentVia]}` : ''}. You can still share it again.
              </Notice>
            )}
            {isCurrent && !isSent && (
              <Notice tone="warn">{monthLabel(month)} isn&apos;t over yet. Reports are usually sent once the month ends.</Notice>
            )}

            <section className="card report-card" aria-label="Report">
              <div className="report-card-head">
                <div>
                  <p className="report-card-kicker">Field service report</p>
                  <h2 className="report-card-month">{monthLabel(month)}</h2>
                </div>
                <div className="report-card-who">
                  <strong>{user?.name || 'Your name'}</strong>
                  <span>{roleLabel(user?.role)}</span>
                </div>
              </div>
              <dl className="report-rows">
                {reportRows({ role: user?.role, totals }).map(([label, value]) => (
                  <div key={label} className="report-row">
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              {!isSent && (
                <div className="field" style={{ padding: '0 22px 22px' }}>
                  <label htmlFor="report-comments">Comments (optional)</label>
                  <textarea id="report-comments" rows={2} value={comments} onChange={e => setComments(e.target.value)} placeholder="Anything your overseer should know" />
                </div>
              )}
            </section>
          </div>

          {/* Sending */}
          <div className="stack">
            <OverseerCard
              editing={editingOverseer}
              setEditing={setEditingOverseer}
              name={user?.overseerName || ''}
              email={user?.overseerEmail || ''}
              phone={user?.overseerPhone || ''}
              onSave={async changes => {
                await updateUser(changes);
                toast('Overseer details saved');
              }}
            />

            <section className="card card-pad">
              <h2 className="card-title">
                <span className="step-dot">1</span> Send it{overseerName ? ` to ${overseerName}` : ''}
              </h2>
              <p className="hint mb-2">Opens your own email or WhatsApp with the report filled in.</p>
              <div className="send-grid">
                <a href={mailtoLink(user?.overseerEmail || '', subject, text)} onClick={() => setUsedVia('email')} className="btn btn-primary">
                  <Mail size={18} /> Email
                </a>
                <a href={whatsappLink(text, user?.overseerPhone)} target="_blank" rel="noreferrer" onClick={() => setUsedVia('whatsapp')} className="btn btn-whatsapp">
                  <MessageCircle size={18} /> WhatsApp
                </a>
                <button type="button" onClick={handleCopy} className="btn btn-secondary">
                  {copied ? <Check size={18} /> : <Copy size={18} />} {copied ? 'Copied' : 'Copy text'}
                </button>
                <button type="button" onClick={handlePdf} className="btn btn-secondary">
                  <FileDown size={18} /> PDF
                </button>
              </div>
              {(!hasEmail || !hasPhone) && (
                <p className="hint mt-1">
                  {!hasEmail && !hasPhone
                    ? "Add your overseer's email or WhatsApp number above and the message goes straight to them."
                    : !hasEmail
                      ? 'No email saved, so you’ll choose the recipient in your email app.'
                      : 'No WhatsApp number saved, so you’ll choose the chat in WhatsApp.'}
                </p>
              )}
              <details className="mt-2">
                <summary className="text-sm muted" style={{ cursor: 'pointer' }}>Preview the message</summary>
                <pre className="pre-text mt-1">{text}</pre>
              </details>
            </section>

            {!isSent && (
              <section className="card card-pad" style={usedVia ? { borderColor: 'var(--primary)', boxShadow: 'var(--ring)' } : undefined}>
                <h2 className="card-title">
                  <span className="step-dot">2</span> {usedVia ? 'Did it go through?' : 'Already sent it?'}
                </h2>
                <p className="hint mb-2">
                  Mark it as sent once your overseer has it. The month is then locked so its numbers stay as you sent them. You can reopen it later if needed.
                </p>
                <button type="button" onClick={handleMarkSent} disabled={saving} className="btn btn-primary btn-block">
                  {saving ? <span className="spinner spinner-sm" style={{ borderTopColor: '#fff' }} /> : <CheckCircle2 size={18} />}
                  {saving ? 'Saving…' : 'Mark as sent'}
                </button>
              </section>
            )}
          </div>
        </div>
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
  const hasAny = !!(name || email || phone);

  if (!editing) {
    return (
      <section className="card card-pad">
        <div className="row" style={{ alignItems: 'center', gap: 12 }}>
          <span className="avatar avatar-soft" aria-hidden="true">
            <UserCheck size={18} />
          </span>
          <p className="text-xs muted strong grow" style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>Group overseer</p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setForm({ overseerName: name, overseerEmail: email, overseerPhone: phone });
              setEditing(true);
            }}
          >
            <Pencil size={15} /> {hasAny ? 'Edit' : 'Add'}
          </button>
        </div>
        {hasAny ? (
          <div className="mt-2" style={{ overflowWrap: 'anywhere' }}>
            <p className="strong">{name || 'Overseer'}</p>
            {email && <p className="text-sm muted">{email}</p>}
            {phone && <p className="text-sm muted">{phone}</p>}
          </div>
        ) : (
          <p className="text-sm muted mt-2">Not added yet. Add them so the report goes straight to them.</p>
        )}
      </section>
    );
  }

  return (
    <form
      className="card card-pad"
      noValidate
      onSubmit={async e => {
        e.preventDefault();
        if (form.overseerEmail.trim() && !isEmail(form.overseerEmail.trim())) return setError('That email address doesn’t look right.');
        setBusy(true);
        setError('');
        try {
          await onSave({ overseerName: form.overseerName.trim(), overseerEmail: form.overseerEmail.trim(), overseerPhone: form.overseerPhone.trim() });
          setEditing(false);
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2 className="card-title mb-2">
        <UserCheck size={18} /> Group overseer
      </h2>
      <div className="field">
        <label htmlFor="ov-name">Name</label>
        <input id="ov-name" maxLength={200} value={form.overseerName} onChange={e => setForm({ ...form, overseerName: e.target.value })} placeholder="e.g. Brother Adeyemi" />
      </div>
      <div className="field">
        <label htmlFor="ov-email">Email</label>
        <input id="ov-email" type="email" inputMode="email" value={form.overseerEmail} onChange={e => setForm({ ...form, overseerEmail: e.target.value })} placeholder="overseer@example.com" />
      </div>
      <div className="field">
        <label htmlFor="ov-phone">WhatsApp number</label>
        <input id="ov-phone" type="tel" inputMode="tel" value={form.overseerPhone} onChange={e => setForm({ ...form, overseerPhone: e.target.value })} placeholder="+234 801 234 5678" maxLength={40} />
        <p className="hint">Include the country code so WhatsApp opens the right chat.</p>
      </div>
      {error && <p className="field-error">{error}</p>}
      <div className="row mt-2" style={{ gap: 10 }}>
        <button type="button" className="btn btn-secondary grow" onClick={() => setEditing(false)}>Cancel</button>
        <button type="submit" className="btn btn-primary grow" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  );
}

export default function PreviewPage() {
  return (
    <AppShell>
      <Suspense fallback={<ScreenLoader />}>
        <PreviewContent />
      </Suspense>
    </AppShell>
  );
}
