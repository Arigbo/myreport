'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import Galaxy from '@/components/reactbits/Galaxy/Galaxy';
import Aurora from '@/components/reactbits/Aurora/Aurora';
import styles from '../wrap.module.css';

gsap.registerPlugin(useGSAP);

/**
 * One full-screen background per chapter, cross-faded as the chapter changes.
 * The two WebGL scenes only mount near their own chapters, so at most one or two GPU canvases run at once.
 */
export default function Backdrop({ chapter }: { chapter: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.utils.toArray<HTMLElement>('[data-layer]').forEach(layer => {
        const index = Number(layer.dataset.layer);
        gsap.to(layer, {
          autoAlpha: index === chapter ? 1 : 0,
          scale: index === chapter ? 1 : 1.06,
          duration: 1.4,
          ease: 'power2.inOut',
          overwrite: true,
        });
      });
    },
    { scope: ref, dependencies: [chapter] },
  );

  return (
    <div ref={ref} className={styles.backdrop} aria-hidden="true">
      <div data-layer="0" className={styles.layer}>
        {chapter <= 1 && (
          <Galaxy
            starColors={['#ffffff', '#c4b5fd', '#a78bfa', '#93c5fd']}
            density={1.1}
            glowIntensity={0.35}
            twinkleIntensity={0.5}
            rotationSpeed={0.04}
            starSpeed={0.35}
            repulsionStrength={1.6}
            clickWarp={false}
            dpr={1.5}
          />
        )}
        <div className={styles.vignette} />
      </div>

      <div data-layer="1" className={`${styles.layer} ${styles.layerWarm}`}>
        <span className={styles.blob} style={{ background: '#ff4f7b', top: '-10%', left: '-15%' }} />
        <span className={styles.blob} style={{ background: '#ffb547', bottom: '-20%', right: '-10%', animationDelay: '-6s' }} />
        <span className={styles.blob} style={{ background: '#ff7a3d', top: '30%', left: '45%', animationDelay: '-11s' }} />
      </div>

      <div data-layer="2" className={`${styles.layer} ${styles.layerCool}`}>
        <div className={styles.grid} />
        <span className={styles.conic} />
      </div>

      <div data-layer="3" className={styles.layer}>
        {chapter >= 2 && (
          <Aurora
            colorStops={['#7c3aed', '#f5d27a', '#3b82f6']}
            amplitude={1.1}
            blend={0.6}
            height={0.55}
            layers={3}
            glow={0.8}
            speed={0.7}
            dpr={1}
          />
        )}
        <div className={styles.vignette} />
      </div>
    </div>
  );
}
