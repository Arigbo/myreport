'use client';

import { useRef, type CSSProperties } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { Volume2, VolumeX } from 'lucide-react';
import type { Track } from '../_lib/soundtrack';
import styles from '../wrap.module.css';

gsap.registerPlugin(useGSAP);

interface NowPlayingProps {
  track: Track;
  visible: boolean;
  enabled: boolean;
  muted: boolean;
  onToggle: () => void;
}

/** The floating "now playing" pill: follows the chapter's track, and holds the sound switch. */
export default function NowPlaying({ track, visible, enabled, muted, onToggle }: NowPlayingProps) {
  const ref = useRef<HTMLDivElement>(null);
  const playing = enabled && !muted;

  useGSAP(
    () => {
      gsap.to(ref.current, { autoAlpha: visible ? 1 : 0, y: visible ? 0 : 24, duration: 0.8, ease: 'power3.out', delay: visible ? 0.6 : 0 });
    },
    { dependencies: [visible] },
  );

  useGSAP(
    () => {
      gsap.from('[data-track-text]', { yPercent: 110, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.06 });
      gsap.fromTo('[data-disc]', { rotate: -120, scale: 0.6 }, { rotate: 0, scale: 1, duration: 0.9, ease: 'back.out(1.7)' });
    },
    { scope: ref, dependencies: [track.id] },
  );

  const subtitle = enabled ? `${track.artist} · ${track.style}` : `${track.artist} · sound off`;

  return (
    <div ref={ref} className={styles.player} style={{ opacity: 0, visibility: 'hidden' }} aria-live="polite">
      <span
        data-disc
        className={styles.disc}
        data-spinning={playing}
        style={{ '--c1': track.colors[0], '--c2': track.colors[1] } as CSSProperties}
      />
      <span className={styles.playerText}>
        <span className={styles.playerClip}>
          <span data-track-text className={styles.playerTitle}>{track.title}</span>
        </span>
        <span className={styles.playerClip}>
          <span data-track-text className={styles.playerArtist}>{subtitle}</span>
        </span>
      </span>
      <span className={styles.eq} data-playing={playing} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <button
        type="button"
        className={styles.soundBtn}
        onClick={onToggle}
        aria-label={playing ? 'Mute soundtrack' : 'Turn soundtrack on'}
      >
        {playing ? <Volume2 size={18} /> : <VolumeX size={18} />}
      </button>
    </div>
  );
}
