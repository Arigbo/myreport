'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { BookOpen, CalendarHeart, Flame, Sun, Trophy } from 'lucide-react';
import SplitText from '@/components/reactbits/SplitText/SplitText';
import ShinyText from '@/components/reactbits/ShinyText/ShinyText';
import ChapterCard from '../_components/ChapterCard';
import { formatDay, formatNumber, type WrapStats } from '../_lib/computeWrap';
import { SOUNDTRACK } from '../_lib/soundtrack';
import styles from '../wrap.module.css';

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface Highlight {
  icon: typeof Trophy;
  eyebrow: string;
  value: string;
  caption: string;
}

function buildHighlights(stats: WrapStats): Highlight[] {
  const list: (Highlight | null)[] = [
    stats.topMonth && stats.topMonth.value > 0
      ? {
          icon: Trophy,
          eyebrow: 'Your biggest month',
          value: stats.topMonth.name,
          caption: stats.showHours
            ? `${formatNumber(stats.topMonth.hours, 1)} hours${stats.topMonth.days ? ` across ${stats.topMonth.days} days` : ''}.`
            : `${stats.topMonth.days} days in the ministry.`,
        }
      : null,
    stats.longestStreak && stats.longestStreak.days >= 2
      ? {
          icon: Flame,
          eyebrow: 'Longest streak',
          value: `${stats.longestStreak.days} days`,
          caption: `In a row, from ${formatDay(stats.longestStreak.start)} to ${formatDay(stats.longestStreak.end)}.`,
        }
      : null,
    stats.favoriteWeekday
      ? {
          icon: Sun,
          eyebrow: 'Your day',
          value: `${stats.favoriteWeekday.name}s`,
          caption: `${Math.round(stats.favoriteWeekday.share * 100)}% of your days out fell on a ${stats.favoriteWeekday.name}.`,
        }
      : null,
    stats.biggestDay
      ? {
          icon: CalendarHeart,
          eyebrow: 'Your biggest day',
          value: formatDay(stats.biggestDay.date),
          caption: `${formatNumber(stats.biggestDay.hours, 1)} hours in a single day.`,
        }
      : null,
    stats.studentsCount > 0
      ? {
          icon: BookOpen,
          eyebrow: 'Bible studies',
          value: `${stats.studentsCount} ${stats.studentsCount === 1 ? 'student' : 'students'}`,
          caption: stats.topStudent
            ? `${formatNumber(stats.studySessions)} study sessions. ${stats.topStudent.name} saw you most, ${stats.topStudent.sessions} times.`
            : `${formatNumber(stats.studySessions)} study sessions this year.`,
        }
      : null,
  ];
  return list.filter((h): h is Highlight => h !== null);
}

/** Chapter 3 — "On a Roll". The year's highlights on a sideways-scrolling reel, then your service personality. */
export default function Highlights({ stats }: { stats: WrapStats }) {
  const ref = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const highlights = buildHighlights(stats);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const track = trackRef.current;
        if (!track || !highlights.length) return;
        const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);

        const reel = gsap.to(track, {
          x: () => -distance(),
          ease: 'none',
          scrollTrigger: {
            trigger: '[data-reel]',
            start: 'top top',
            end: () => `+=${distance() + window.innerHeight * 0.3}`,
            pin: true,
            scrub: 0.8,
            invalidateOnRefresh: true,
          },
        });

        gsap.utils.toArray<HTMLElement>('[data-highlight]').forEach(card => {
          gsap.from(card.querySelector('[data-highlight-value]'), {
            yPercent: 70,
            opacity: 0,
            duration: 0.8,
            ease: 'power2.out',
            scrollTrigger: { trigger: card, containerAnimation: reel, start: 'left 85%', once: true },
          });
          gsap.from(card, {
            rotate: 6,
            scale: 0.9,
            ease: 'power2.out',
            scrollTrigger: { trigger: card, containerAnimation: reel, start: 'left 100%', end: 'left 45%', scrub: true },
          });
        });

        gsap.from('[data-persona-ring]', {
          scale: 0.4,
          opacity: 0,
          rotate: -90,
          ease: 'expo.out',
          duration: 1.6,
          scrollTrigger: { trigger: '[data-persona]', start: 'top 60%', toggleActions: 'play none none reverse' },
        });
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [highlights.length] },
  );

  return (
    <section ref={ref} data-chapter="2" className={styles.chapter}>
      <ChapterCard index={2} title="The highlights" track={SOUNDTRACK[2]} />

      {highlights.length > 0 && (
        <div data-reel className={styles.reel}>
          <div ref={trackRef} className={styles.reelTrack}>
            <div className={styles.reelIntro}>
              <p className={styles.eyebrow}>Moments that stood out</p>
              <p className={styles.reelIntroText}>
                Your {stats.year}, <em>in {highlights.length} frames.</em>
              </p>
            </div>
            {highlights.map((h, i) => (
              <article key={h.eyebrow} data-highlight className={styles.highlight} data-tone={i % 2}>
                <div className={styles.highlightTop}>
                  <h.icon size={26} strokeWidth={1.75} />
                  <span>
                    {String(i + 1).padStart(2, '0')} / {String(highlights.length).padStart(2, '0')}
                  </span>
                </div>
                <p className={styles.highlightEyebrow}>{h.eyebrow}</p>
                <p data-highlight-value className={styles.highlightValue}>
                  {h.value}
                </p>
                <p className={styles.highlightCaption}>{h.caption}</p>
              </article>
            ))}
          </div>
        </div>
      )}

      <div data-persona className={styles.persona}>
        <span data-persona-ring className={styles.personaRingWrap} aria-hidden="true">
          <span className={styles.personaRing} />
        </span>
        <ShinyText text="Your service personality" color="rgba(198,255,77,0.75)" shineColor="#ffffff" speed={2.4} className={styles.eyebrow} />
        <SplitText
          text={stats.persona.title}
          tag="h2"
          className={styles.personaTitle}
          splitType="chars"
          effect="pop"
          delay={45}
          threshold={0.3}
        />
        <SplitText text={stats.persona.blurb} tag="p" className={styles.personaBlurb} splitType="words" effect="blur" delay={60} threshold={0.3} />
      </div>
    </section>
  );
}
