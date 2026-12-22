'use client';

import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import SplitText from '@/components/reactbits/SplitText/SplitText';
import ScrollFloat from '@/components/reactbits/ScrollFloat/ScrollFloat';
import { formatDay, type WrapStats } from '../_lib/computeWrap';
import styles from '../wrap.module.css';

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Chapter 1 — "First Light". A quiet opening under the stars. */
export default function Opening({ stats, started }: { stats: WrapStats; started: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [showSub, setShowSub] = useState(false);

  useEffect(() => {
    if (!started) return;
    const timer = window.setTimeout(() => setShowSub(true), 1300);
    return () => window.clearTimeout(timer);
  }, [started]);

  useGSAP(
    () => {
      // The hero sinks and blurs as you scroll past it.
      gsap.to('[data-hero-inner]', {
        yPercent: -18,
        opacity: 0,
        filter: 'blur(10px)',
        ease: 'none',
        scrollTrigger: { trigger: '[data-hero]', start: 'top top', end: 'bottom top', scrub: true },
      });
      gsap.fromTo(
        '[data-cue]',
        { opacity: 0 },
        { opacity: 1, delay: 2.6, duration: 1, scrollTrigger: { trigger: '[data-hero]', start: 'top top', toggleActions: 'play none none none' } },
      );
    },
    { scope: ref, dependencies: [started], revertOnUpdate: true },
  );

  return (
    <section ref={ref} data-chapter="0" className={styles.chapter}>
      <div data-hero className={styles.hero}>
        <div data-hero-inner className={styles.heroInner}>
          {started && (
            <SplitText
              text={`Hey, ${stats.firstName}.`}
              tag="h1"
              className={styles.heroTitle}
              trigger="load"
              effect="blur"
              splitType="chars"
              delay={70}
              duration={1.6}
            />
          )}
          {showSub && (
            <SplitText
              text={`This was your ${stats.year}.`}
              tag="p"
              className={styles.heroSub}
              trigger="load"
              effect="rise"
              splitType="words"
              delay={140}
              duration={1.2}
            />
          )}
        </div>
        <div data-cue className={styles.scrollCue} style={{ opacity: 0 }}>
          <span>Scroll</span>
          <i />
        </div>
      </div>

      <div className={styles.floatBlock}>
        <ScrollFloat effect="blur" scrub={false} textClassName={styles.floatText} stagger={0.02}>
          Some mornings were easy.
        </ScrollFloat>
        <ScrollFloat effect="blur" scrub={false} textClassName={styles.floatText} stagger={0.02}>
          Some mornings, you went anyway.
        </ScrollFloat>
      </div>

      {stats.firstDay && (
        <div className={styles.statement}>
          <p className={styles.statementEyebrow}>It started on</p>
          <SplitText
            text={formatDay(stats.firstDay, true)}
            tag="h2"
            className={styles.statementBig}
            splitType="words"
            effect="skew"
            delay={110}
            threshold={0.25}
          />
          <SplitText
            text="and you kept going."
            tag="p"
            className={styles.statementSerif}
            splitType="words"
            effect="fade"
            delay={160}
            threshold={0.25}
          />
        </div>
      )}
    </section>
  );
}
