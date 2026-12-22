'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import Noise from '@/components/reactbits/Noise/Noise';
import Backdrop from './Backdrop';
import Gate from './Gate';
import NowPlaying from './NowPlaying';
import TopBar from './TopBar';
import Opening from '../_chapters/Opening';
import Numbers from '../_chapters/Numbers';
import Highlights from '../_chapters/Highlights';
import Finale from '../_chapters/Finale';
import type { WrapStats } from '../_lib/computeWrap';
import { renderShareCard } from '../_lib/shareCard';
import { SOUNDTRACK } from '../_lib/soundtrack';
import { useLenis } from '../_lib/useLenis';
import { useSoundtrack } from '../_lib/useSoundtrack';
import styles from '../wrap.module.css';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const ACCENTS = [
  { a: '#a78bfa', b: '#c4b5fd' },
  { a: '#ffb547', b: '#ff4f7b' },
  { a: '#5ef2ff', b: '#c6ff4d' },
  { a: '#f5d27a', b: '#a78bfa' },
];

interface WrapExperienceProps {
  stats: WrapStats;
  years: number[];
  demo: boolean;
  onYearChange: (year: number) => void;
}

export default function WrapExperience({ stats, years, demo, onYearChange }: WrapExperienceProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const gateRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLElement>(null);
  const [started, setStarted] = useState(false);
  const [gateGone, setGateGone] = useState(false);
  const [chapter, setChapter] = useState(0);
  const lenisRef = useLenis();
  const sound = useSoundtrack(SOUNDTRACK);
  const { enabled: soundEnabled, play: playTrack } = sound;

  // Chapter tracking + the story progress bar.
  useGSAP(
    () => {
      if (!stats.hasData) return;
      const fills = gsap.utils.toArray<HTMLElement>('[data-segment-fill]', topRef.current);
      gsap.utils.toArray<HTMLElement>('[data-chapter]').forEach((section, i) => {
        ScrollTrigger.create({
          trigger: section,
          start: 'top 55%',
          end: 'bottom 55%',
          // Measure after the pinned scenes inside each chapter have added their scroll distance.
          refreshPriority: -1,
          onToggle: self => self.isActive && setChapter(i),
          onUpdate: self => fills[i] && gsap.set(fills[i], { scaleX: self.progress }),
          onLeave: () => fills[i] && gsap.set(fills[i], { scaleX: 1 }),
          onLeaveBack: () => fills[i] && gsap.set(fills[i], { scaleX: 0 }),
        });
      });

      // Triggers are created child-first by React; sort them into page order before measuring.
      const refresh = () => {
        ScrollTrigger.sort();
        ScrollTrigger.refresh();
      };
      const raf = requestAnimationFrame(refresh);
      document.fonts?.ready.then(refresh);
      return () => cancelAnimationFrame(raf);
    },
    { scope: rootRef, dependencies: [stats] },
  );

  // Each chapter retints the page and hands over to its song.
  useEffect(() => {
    if (rootRef.current) {
      gsap.to(rootRef.current, { '--accent': ACCENTS[chapter].a, '--accent-2': ACCENTS[chapter].b, duration: 1.2, ease: 'power2.inOut' });
    }
    if (soundEnabled) playTrack(chapter);
  }, [chapter, soundEnabled, playTrack]);

  const handleStart = useCallback(
    (withSound: boolean) => {
      if (withSound) sound.start(0);
      setStarted(true);
      const gate = gateRef.current;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const done = () => {
        setGateGone(true);
        lenisRef.current?.start();
        ScrollTrigger.refresh();
      };
      if (!gate || reduce) return done();
      gsap
        .timeline({ onComplete: done })
        .to(gate.querySelector('[data-gate-content]'), { y: -40, opacity: 0, filter: 'blur(12px)', duration: 0.7, ease: 'power3.in' })
        .to(gate, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.1, ease: 'expo.inOut' }, 0.35);
    },
    [sound, lenisRef],
  );

  const handleSoundButton = useCallback(() => {
    if (!sound.enabled) sound.start(chapter);
    else sound.toggleMute();
  }, [sound, chapter]);

  const jumpTo = useCallback(
    (index: number) => {
      const target = rootRef.current?.querySelector<HTMLElement>(`[data-chapter="${index}"]`);
      if (target && lenisRef.current) lenisRef.current.scrollTo(target, { duration: 2.2 });
    },
    [lenisRef],
  );

  const replay = useCallback(() => {
    lenisRef.current?.scrollTo(0, { duration: 3.2 });
  }, [lenisRef]);

  const saveImage = useCallback(
    async (share: boolean) => {
      const root = rootRef.current;
      if (!root) return;
      const css = getComputedStyle(root);
      const blob = await renderShareCard(stats, {
        display: css.getPropertyValue('--font-display').trim() || 'sans-serif',
        serif: css.getPropertyValue('--font-serif').trim() || 'serif',
      });
      if (!blob) return;
      const fileName = `myreport-wrapped-${stats.year}.png`;
      const file = new File([blob], fileName, { type: 'image/png' });
      if (share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: `My ${stats.year} in service` });
          return;
        } catch {
          return; // Share sheet dismissed.
        }
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    },
    [stats],
  );

  const accent = ACCENTS[0];

  return (
    <div
      ref={rootRef}
      className={styles.root}
      style={{ '--accent': accent.a, '--accent-2': accent.b } as CSSProperties}
    >
      <Backdrop chapter={chapter} />
      <Noise fixed opacity={0.09} fps={18} blendMode="overlay" zIndex={1} />

      {stats.hasData && (
        <>
          <TopBar ref={topRef} year={stats.year} demo={demo} visible={gateGone} onJump={jumpTo} />
          <main className={styles.main}>
            <Opening stats={stats} started={started} />
            <Numbers stats={stats} />
            <Highlights stats={stats} />
            <Finale stats={stats} onReplay={replay} onSaveImage={saveImage} />
          </main>
          <NowPlaying
            track={SOUNDTRACK[chapter]}
            visible={gateGone}
            enabled={sound.enabled}
            muted={sound.muted}
            onToggle={handleSoundButton}
          />
        </>
      )}

      {!gateGone && (
        <Gate ref={gateRef} stats={stats} years={years} demo={demo} onYearChange={onYearChange} onStart={handleStart} />
      )}
    </div>
  );
}
