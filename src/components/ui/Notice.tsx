import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Sparkles } from 'lucide-react';

type Tone = 'info' | 'success' | 'warn' | 'error' | 'brand';

const ICONS: Record<Tone, React.ComponentType<{ size?: number }>> = {
  info: Info,
  success: CheckCircle2,
  warn: AlertTriangle,
  error: AlertCircle,
  brand: Sparkles,
};

interface NoticeProps {
  tone?: Tone;
  title?: React.ReactNode;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  icon?: React.ReactNode;
  /** Put the actions beside the text on wider screens. */
  inline?: boolean;
  className?: string;
  role?: 'alert' | 'status';
}

export default function Notice({ tone = 'info', title, children, actions, icon, inline, className = '', role }: NoticeProps) {
  const Icon = ICONS[tone];
  return (
    <div className={`notice ${tone}${inline ? ' notice-inline' : ''} ${className}`} role={role ?? (tone === 'error' ? 'alert' : undefined)}>
      {icon ?? <Icon size={18} />}
      <div className="notice-body">
        {title && <strong className="notice-title">{title}</strong>}
        {children}
      </div>
      {actions && <div className="notice-actions">{actions}</div>}
    </div>
  );
}
