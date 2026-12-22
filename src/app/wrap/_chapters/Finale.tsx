'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ImageDown, LayoutDashboard, RotateCcw, Share2 } from 'lucide-react';
import ScrollFloat from '@/components/reactbits/ScrollFloat/ScrollFloat';
import SplitText from '@/components/reactbits/SplitText/SplitText';
import GradientText from '@/components/reactbits/GradientText/GradientText';
import ChapterCard from '../_components/ChapterCard';
import { type WrapStats } from '../_lib/computeWrap';
import { cardStats } from '../_lib/shareCard';
import { SOUNDTRACK } from '../_lib/soundtrack';
import styles from '../wrap.module.css';

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface FinaleProps {
  stats: WrapStats;
  onReplay: () => void;
  onSaveImage: (share: boolean) => Promise<void>;
}

/** Chapter 4 — "Purpose". The closing words, the year on one card, and the credits. */
export default function Finale({ stats, onReplay, onSaveImage }: FinaleProps) {
  const ref = useRef<HTMLElement>(null);
  const [busy, setBusy] = useState<'save' | 'share' | null>(null);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const lines = stats.showHours
    ? ['Every hour.', 'Every door.', 'Every conversation.']
    : ['Every door.', 'Every visit.', 'Every conversation.'];

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          '[data-purpose-word]',
          { scale: 0.5, opacity: 0, filter: 'blur(24px)' },
          {
            scale: 1,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 1.2,
            ease: 'power2.out',
            scrollTrigger: { trigger: '[data-purpose]', start: 'top 70%', once: true },
          },
        );
        gsap.from('[data-summary]', {
          y: 120,
          rotateX: 18,
          opacity: 0,
          duration: 1.4,
          ease: 'expo.out',
          scrollTrigger: { trigger: '[data-summary]', start: 'top 85%', toggleActions: 'play none none reverse' },
        });
        gsap.from('[data-summary-stat]', {
          y: 30,
          opacity: 0,
          duration: 0.9,
          ease: 'power3.out',
          stagger: 0.08,
          delay: 0.35,
          scrollTrigger: { trigger: '[data-summary]', start: 'top 85%', toggleActions: 'play none none reverse' },
        });
        gsap.from('[data-credit-line]', {
          y: 40,
          opacity: 0,
          duration: 1,
          ease: 'power3.out',
          stagger: 0.12,
          scrollTrigger: { trigger: '[data-credits]', start: 'top 80%' },
        });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  const save = async (share: boolean) => {
    setBusy(share ? 'share' : 'save');
    try {
      await onSaveImage(share);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section ref={ref} data-chapter="3" className={styles.chapter}>
      <ChapterCard index={3} title="Purpose" track={SOUNDTRACK[3]} />

      <div className={styles.floatBlock}>
        {lines.map(line => (
          <ScrollFloat key={line} effect="flip" scrub={false} textClassName={styles.floatText} stagger={0.025}>
            {line}
          </ScrollFloat>
        ))}
      </div>

      <div data-purpose className={styles.purpose}>
        <SplitText text="It all had" tag="p" className={styles.purposeLead} splitType="words" effect="rise" delay={120} threshold={0.3} />
        <div data-purpose-word className={styles.purposeWord}>
          <GradientText colors={['#f5d27a', '#ffffff', '#c4b5fd', '#f5d27a']} animationSpeed={6} glow={0.5}>
            purpose.
          </GradientText>
        </div>
      </div>

      <div className={styles.summaryWrap}>
        <article data-summary className={styles.summary} aria-label={`${stats.year} summary`}>
          <header className={styles.summaryHead}>
            <span>MyReport · Wrapped</span>
            <span>{stats.year}</span>
          </header>
          <p className={styles.summaryName}>
            <em>{stats.firstName}&apos;s</em> year in service
          </p>
          <p className={styles.summaryPersona}>{stats.persona.title}</p>
          <div className={styles.summaryGrid}>
            {cardStats(stats).map(s => (
              <div key={s.label} data-summary-stat className={styles.summaryStat}>
                <span>{s.label}</span>
                <strong>{s.value}</strong>
              </div>
            ))}
          </div>
          {stats.topMonth && stats.topMonth.value > 0 && (
            <p className={styles.summaryFoot}>
              Biggest month <strong>{stats.topMonth.name}</strong>
            </p>
          )}
        </article>

        <div className={styles.actions}>
          <button type="button" className={styles.playBtn} onClick={() => save(false)} disabled={busy !== null}>
            <ImageDown size={18} /> {busy === 'save' ? 'Saving…' : 'Save image'}
          </button>
          {canShare && (
            <button type="button" className={styles.ghostBtn} onClick={() => save(true)} disabled={busy !== null}>
              <Share2 size={18} /> {busy === 'share' ? 'Opening…' : 'Share'}
            </button>
          )}
          <button type="button" className={styles.ghostBtn} onClick={onReplay}>
            <RotateCcw size={18} /> Watch again
          </button>
          <Link href="/" className={styles.ghostBtn}>
            <LayoutDashboard size={18} /> Dashboard
          </Link>
        </div>
      </div>

      <footer data-credits className={styles.credits}>
        <p data-credit-line className={styles.eyebrow}>Original soundtrack</p>
        <ol className={styles.creditList}>
          {SOUNDTRACK.map((t, i) => (
            <li key={t.id} data-credit-line className={styles.creditLine}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <strong>{t.title}</strong>
              <em>{t.style}</em>
            </li>
          ))}
        </ol>
        <p data-credit-line className={styles.creditFine}>Composed for MyReport and played live in your browser.</p>
        <p data-credit-line className={styles.creditNote}>See you next year.</p>
      </footer>
    </section>
  );
}
