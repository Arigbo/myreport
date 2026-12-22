'use client';

import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md';
  /** Render the body as a form; the footer's submit button submits it. */
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  role?: 'dialog' | 'alertdialog';
  /** Hide the close (×) button, e.g. for confirmations that have their own Cancel. */
  hideClose?: boolean;
}

/**
 * A dialog that is a centred card on larger screens and a bottom sheet on phones.
 * Escape closes it, focus moves into it and comes back afterwards, and the page behind doesn't scroll.
 */
export default function Modal({ title, subtitle, onClose, children, footer, size = 'md', onSubmit, role = 'dialog', hideClose }: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    // With a mouse, jump to the first field. On touch screens focus the panel instead, so the keyboard
    // doesn't pop up over a sheet that has only just opened.
    if (panel && !panel.contains(document.activeElement)) {
      const finePointer = window.matchMedia('(pointer: fine)').matches;
      const first = finePointer
        ? panel.querySelector<HTMLElement>('[data-autofocus], input:not([disabled]):not([type="checkbox"]), textarea:not([disabled])')
        : panel.querySelector<HTMLElement>('[data-autofocus]');
      (first ?? panel).focus({ preventScroll: true });
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
      if (e.key === 'Tab' && panel) {
        const focusable = panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);

    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, []);

  const content = (
    <>
      <div className="modal-grabber" aria-hidden="true" />
      <div className="modal-header">
        <div className="grow">
          <h2 id={titleId} className="modal-title">{title}</h2>
          {subtitle && <p className="modal-subtitle">{subtitle}</p>}
        </div>
        {!hideClose && (
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        )}
      </div>
      <div className="modal-body">{children}</div>
      {footer && <div className="modal-footer">{footer}</div>}
    </>
  );

  return (
    <div
      className="modal-backdrop"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={`modal${size === 'sm' ? ' modal-sm' : ''}`}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        {onSubmit ? (
          <form onSubmit={onSubmit} noValidate style={{ display: 'contents' }}>
            {content}
          </form>
        ) : (
          content
        )}
      </div>
    </div>
  );
}
