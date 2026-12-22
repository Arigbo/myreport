import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

interface PageHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  eyebrow?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string } | { onClick: () => void; label: string };
}

export default function PageHeader({ title, subtitle, eyebrow, actions, back }: PageHeaderProps) {
  return (
    <>
      {back &&
        ('href' in back ? (
          <Link href={back.href} className="back-link">
            <ArrowLeft size={16} /> {back.label}
          </Link>
        ) : (
          <button type="button" onClick={back.onClick} className="back-link">
            <ArrowLeft size={16} /> {back.label}
          </button>
        ))}
      <header className="page-header">
        <div className="page-header-text">
          {eyebrow && <p className="page-eyebrow">{eyebrow}</p>}
          <h1 className="page-title">{title}</h1>
          {subtitle && <p className="page-subtitle">{subtitle}</p>}
        </div>
        {actions && <div className="page-actions">{actions}</div>}
      </header>
    </>
  );
}
