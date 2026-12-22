'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import ChapterCard from '../_components/ChapterCard';
import CountUp from '../_components/CountUp';
import { formatNumber, type WrapStats } from '../_lib/computeWrap';
import { SOUNDTRACK } from '../_lib/soundtrack';
import styles from '../wrap.module.css';

gsap.registerPlugin(ScrollTrigger, useGSAP);

function heroNote(stats: WrapStats) {
  if (stats.showHours) {
    const days = stats.totalHours / 24;
    if (days >= 2) return `That's ${formatNumber(days, 1)} full days, end to end.`;
    const weekly = stats.totalHours / 52;
    return `About ${formatNumber(weekly, 1)} hours, every week of the year.`;
  }
  return `Across ${stats.monthsActive} ${stats.monthsActive === 1 ? 'month' : 'months'} of the year.`;
}

/** Chapter 2 — "Doorsteps". The year in numbers: one huge counter, a grid of totals, and the monthly rhythm. */
export default function Numbers({ stats }: { stats: WrapStats }) {
  const ref = useRef<HTMLElement>(null);
  const numberRef = useRef<HTMLSpanElement>(null);
  const hero = stats.showHours ? stats.totalHours : stats.daysOut;
  const heroDecimals = Number.isInteger(hero) ? 0 : 1;
  const max = Math.max(1, ...stats.monthly.map(m => m.value));

  const tiles = [
    stats.showHours && stats.daysOut > 0 && { value: stats.daysOut, label: 'days in service', note: `in ${stats.monthsActive} months` },
    { value: stats.returnVisits, label: 'return visits', note: 'people you went back to see' },
    stats.publications > 0 && { value: stats.publications, label: 'publications placed', note: 'left behind to be read' },
    stats.peakStudies > 0 && { value: stats.peakStudies, label: 'Bible studies in a month', note: 'at your busiest' },
  ].filter(Boolean) as { value: number; label: string; note: string }[];

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      const el = numberRef.current;
      const write = (v: number) => {
        if (el) el.textContent = formatNumber(heroDecimals ? Math.round(v * 10) / 10 : Math.round(v), heroDecimals);
      };

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // The hero number holds still on screen for a moment. It counts up once, on its own clock, so it
        // always ends on the real total, wherever the scrolling stops.
        ScrollTrigger.create({ trigger: '[data-big]', start: 'top top', end: '+=100%', pin: true });
        const counter = { v: 0 };
        write(0);
        gsap
          .timeline({ scrollTrigger: { trigger: '[data-big]', start: 'top 60%', once: true } })
          .from('[data-big-eyebrow]', { y: 30, opacity: 0, duration: 0.4 })
          .to(counter, { v: hero, duration: 1.6, ease: 'power2.out', onUpdate: () => write(counter.v), onComplete: () => write(hero) }, 0.15)
          .fromTo('[data-big-number]', { scale: 0.55, filter: 'blur(14px)' }, { scale: 1, filter: 'blur(0px)', duration: 0.9, ease: 'power3.out' }, 0.15)
          .from('[data-big-label]', { y: 40, opacity: 0, duration: 0.5 }, 1)
          .from('[data-big-note]', { y: 30, opacity: 0, duration: 0.5 }, 1.25);

        // Tiles fly in as a batch.
        ScrollTrigger.batch('[data-tile]', {
          start: 'top 88%',
          once: true,
          onEnter: batch =>
            gsap.from(batch, { y: 90, rotate: (i: number) => (i % 2 ? 4 : -4), opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.12 }),
        });

        // Monthly bars grow as the chart scrolls in...
        gsap
          .timeline({ scrollTrigger: { trigger: '[data-chart]', start: 'top 75%', once: true } })
          .from('[data-chart-head]', { y: 60, opacity: 0, duration: 0.5 })
          .from('[data-bar]', { scaleY: 0, duration: 0.9, ease: 'power2.out', stagger: 0.05 }, 0.15)
          .from('[data-bar-label]', { opacity: 0, duration: 0.4, stagger: 0.05 }, 0.3);

        // ...then it holds still while the biggest month lights up.
        const hold = gsap.timeline({
          scrollTrigger: { trigger: '[data-chart]', start: 'top top', end: '+=70%', pin: true, scrub: 0.6 },
        });
        if (ref.current?.querySelector('[data-bar-top]')) {
          hold
            .to('[data-bar]:not([data-bar-top])', { opacity: 0.35, duration: 0.3 })
            .to('[data-bar-top]', { backgroundColor: '#ffffff', boxShadow: '0 0 60px rgba(255,181,71,0.85)', duration: 0.3 }, '<')
            .from('[data-bar-tag]', { y: 20, opacity: 0, duration: 0.3 }, '<');
        }
        hold.to({}, { duration: 0.4 });
      });

      mm.add('(prefers-reduced-motion: reduce)', () => write(hero));
      return () => mm.revert();
    },
    { scope: ref, dependencies: [hero] },
  );

  return (
    <section ref={ref} data-chapter="1" className={styles.chapter}>
      <ChapterCard index={1} title="By the numbers" track={SOUNDTRACK[1]} />

      <div data-big className={styles.bigStat}>
        <p data-big-eyebrow className={styles.eyebrow}>
          {stats.showHours ? 'This year you gave' : 'This year you went out on'}
        </p>
        <div data-big-number className={styles.bigNumber}>
          <span ref={numberRef}>{formatNumber(hero, heroDecimals)}</span>
        </div>
        <p data-big-label className={styles.bigLabel}>
          {stats.showHours ? 'hours to the ministry' : 'days in the ministry'}
        </p>
        <p data-big-note className={styles.bigNote}>{heroNote(stats)}</p>
      </div>

      <div className={styles.tiles}>
        {tiles.map((tile, i) => (
          <div key={tile.label} data-tile className={styles.tile} data-tone={i % 3}>
            <CountUp value={tile.value} className={styles.tileValue} />
            <p className={styles.tileLabel}>{tile.label}</p>
            <p className={styles.tileNote}>{tile.note}</p>
          </div>
        ))}
      </div>

      <div data-chart className={styles.chartWrap}>
        <div data-chart-head className={styles.chartHead}>
          <p className={styles.eyebrow}>Your rhythm</p>
          <h3 className={styles.chartTitle}>Month by month</h3>
          <p className={styles.chartSub}>{stats.showHours ? 'Hours each month' : 'Days in the ministry each month'}</p>
        </div>
        <div className={styles.chart} role="img" aria-label={stats.monthly.map(m => `${m.name}: ${formatNumber(m.value, 1)}`).join(', ')}>
          {stats.monthly.map(m => {
            const isTop = stats.topMonth?.index === m.index && m.value > 0;
            const pct = Math.max(2, (m.value / max) * 100);
            return (
              <div key={m.index} className={styles.barCol}>
                <div className={styles.barTrack}>
                  {isTop && (
                    <span data-bar-tag className={styles.barTag} style={{ bottom: `calc(${pct}% + 10px)` }}>
                      {formatNumber(m.value, 1)}
                    </span>
                  )}
                  <span
                    data-bar
                    {...(isTop ? { 'data-bar-top': '' } : {})}
                    className={styles.bar}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span data-bar-label className={styles.barLabel}>
                  {m.short}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
