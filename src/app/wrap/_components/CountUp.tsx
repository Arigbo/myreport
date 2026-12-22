'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { formatNumber } from '../_lib/computeWrap';

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Counts from zero to `value` with GSAP the first time it scrolls into view. */
export default function CountUp({ value, duration = 1.8, className }: { value: number; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const decimals = Number.isInteger(value) ? 0 : 1;

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.textContent = formatNumber(value, decimals);
        return;
      }
      const counter = { v: 0 };
      el.textContent = '0';
      gsap.to(counter, {
        v: value,
        duration,
        ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
        onUpdate: () => {
          el.textContent = formatNumber(decimals ? Math.round(counter.v * 10) / 10 : Math.round(counter.v), decimals);
        },
      });
    },
    { dependencies: [value, duration] },
  );

  return (
    <span ref={ref} className={className}>
      {formatNumber(value, decimals)}
    </span>
  );
}
