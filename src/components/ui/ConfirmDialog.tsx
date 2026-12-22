'use client';

import React, { useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import Modal from './Modal';

interface ConfirmDialogProps {
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  tone?: 'danger' | 'warn' | 'brand';
  icon?: React.ReactNode;
  onCancel: () => void;
  /** May be async: the dialog shows progress and any error, and stays open if it fails. */
  onConfirm: () => Promise<void> | void;
}

/** Asks before something that can't easily be undone. */
export default function ConfirmDialog({ title, body, confirmLabel, tone = 'danger', icon, onCancel, onConfirm }: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
    } catch (err) {
      setError((err as Error).message || 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  return (
    <Modal
      size="sm"
      role="alertdialog"
      hideClose
      title={
        <>
          <span className={`confirm-icon ${tone}`} aria-hidden="true">
            {icon ?? (tone === 'danger' ? <Trash2 size={24} /> : <AlertTriangle size={24} />)}
          </span>
          {title}
        </>
      }
      onClose={busy ? () => {} : onCancel}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
            onClick={confirm}
            disabled={busy}
          >
            {busy ? <span className="spinner spinner-sm" style={{ borderTopColor: '#fff' }} /> : null}
            {busy ? 'Working…' : confirmLabel}
          </button>
        </>
      }
    >
      <div className="muted" style={{ lineHeight: 1.6 }}>{body}</div>
      {error && <div className="notice error mt-2">{error}</div>}
    </Modal>
  );
}
