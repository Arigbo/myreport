'use client';

import { forwardRef } from 'react';
import Link from 'next/link';
import { Headphones, Play } from 'lucide-react';
import ShinyText from '@/components/reactbits/ShinyText/ShinyText';
import GradientText from '@/components/reactbits/GradientText/GradientText';
import type { WrapStats } from '../_lib/computeWrap';
import styles from '../wrap.module.css';

interface GateProps {
  stats: WrapStats;
  years: number[];
  demo: boolean;
  onYearChange: (year: number) => void;
  onStart: (withSound: boolean) => void;
}

const Gate = forwardRef<HTMLDivElement, GateProps>(function Gate({ stats, years, demo, onYearChange, onStart }, ref) {
  return (
    <div ref={ref} className={styles.gate} role="dialog" aria-modal="true" aria-labelledby="wrap-gate-title">
      <div className={styles.gateInner} data-gate-content>
        <ShinyText text="MyReport · Wrapped" color="rgba(245,243,255,0.55)" shineColor="#ffffff" speed={3} className={styles.kicker} />

        <h1 id="wrap-gate-title" className={styles.gateYear}>
          <GradientText colors={['#c4b5fd', '#ffffff', '#f5d27a', '#ff8fb1']} animationSpeed={7} glow={0.35}>
            {stats.year}
          </GradientText>
        </h1>

        <p className={styles.gateLead}>
          {stats.hasData ? (
            <>
              <em>{stats.firstName},</em> your year in service is ready.
            </>
          ) : (
            <>Nothing logged in {stats.year} yet.</>
          )}
        </p>

        {years.length > 1 && (
          <div className={styles.yearPills} role="group" aria-label="Choose a year">
            {years.map(y => (
              <button
                key={y}
                type="button"
                className={styles.yearPill}
                aria-pressed={y === stats.year}
                onClick={() => onYearChange(y)}
              >
                {y}
              </button>
            ))}
          </div>
        )}

        {stats.hasData ? (
          <div className={styles.gateActions}>
            <button type="button" className={styles.playBtn} onClick={() => onStart(true)} autoFocus>
              <Play size={20} fill="currentColor" /> Play my wrap
            </button>
            <button type="button" className={styles.quietBtn} onClick={() => onStart(false)}>
              Watch without sound
            </button>
          </div>
        ) : (
          <div className={styles.gateActions}>
            {!demo && (
              <Link href="/new-report" className={styles.playBtn}>
                Log a report
              </Link>
            )}
            <Link href="/wrap?demo=1" className={styles.quietBtn}>
              Preview with sample data
            </Link>
          </div>
        )}

        {stats.hasData && (
          <p className={styles.gateHint}>
            <Headphones size={16} /> Best with sound on · original score · scroll at your own pace
          </p>
        )}
      </div>
    </div>
  );
});

export default Gate;
