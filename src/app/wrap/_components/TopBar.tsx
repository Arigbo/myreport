'use client';

import { forwardRef } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { SOUNDTRACK } from '../_lib/soundtrack';
import styles from '../wrap.module.css';

interface TopBarProps {
  year: number;
  demo: boolean;
  visible: boolean;
  onJump: (chapter: number) => void;
}

const CHAPTER_NAMES = ['Opening', 'By the numbers', 'Highlights', 'Purpose'];

/** Story-style progress: one segment per chapter, each filling as you scroll through it. */
const TopBar = forwardRef<HTMLElement, TopBarProps>(function TopBar({ year, demo, visible, onJump }, ref) {
  return (
    <header ref={ref} className={styles.topbar} data-visible={visible}>
      <nav className={styles.progress} aria-label="Chapters">
        {SOUNDTRACK.map((track, i) => (
          <button
            key={track.id}
            type="button"
            className={styles.segment}
            onClick={() => onJump(i)}
            aria-label={`Go to chapter ${i + 1}: ${CHAPTER_NAMES[i]}`}
          >
            <span data-segment-fill className={styles.segmentFill} />
          </button>
        ))}
      </nav>
      <div className={styles.topRow}>
        <Link href="/" className={styles.brand}>
          <span className={styles.brandLogo} aria-hidden="true" />
          MyReport <em>Wrapped {year}</em>
        </Link>
        <div className={styles.topRight}>
          {demo && <span className={styles.badge}>Sample data</span>}
          <Link href="/" className={styles.closeBtn} aria-label="Close and go back to the dashboard">
            <X size={20} />
          </Link>
        </div>
      </div>
    </header>
  );
});

export default TopBar;
