'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { Music2 } from 'lucide-react';
import SplitText from '@/components/reactbits/SplitText/SplitText';
import type { Track } from '../_lib/soundtrack';
import styles from '../wrap.module.css';

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** The title screen that opens each chapter: a big numeral, the chapter name, and its song. */
export default function ChapterCard({ index, title, track }: { index: number; title: string; track: Track }) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const tl = gsap.timeline({
        scrollTrigger: { trigger: ref.current, start: 'top 65%', end: 'bottom 20%', toggleActions: 'play none none reverse' },
      });
      tl.from('[data-numeral]', { yPercent: 105, duration: 1.1, ease: 'expo.out' })
        .from('[data-rule]', { scaleX: 0, duration: 0.9, ease: 'power3.inOut' }, 0.15)
        .from('[data-credit]', { y: 16, opacity: 0, duration: 0.7, ease: 'power3.out' }, 0.5);

      // Drift the numeral as the card scrolls away.
      gsap.to('[data-numeral-wrap]', {
        yPercent: -30,
        ease: 'none',
        scrollTrigger: { trigger: ref.current, start: 'center center', end: 'bottom top', scrub: true },
      });
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className={styles.chapterCard}>
      <div data-numeral-wrap className={styles.numeralClip}>
        <span data-numeral className={styles.numeral}>
          {String(index + 1).padStart(2, '0')}
        </span>
      </div>
      <span data-rule className={styles.rule} />
      <SplitText text={title} tag="h2" className={styles.chapterTitle} splitType="chars" effect="flip" delay={35} threshold={0.2} textAlign="left" />
      <p data-credit className={styles.credit}>
        <Music2 size={16} /> {track.title} <span>— {track.artist}</span>
      </p>
    </div>
  );
}
