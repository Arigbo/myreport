'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Track } from './soundtrack';
import { buildGraph, type Piece } from './score';

const FADE_SECONDS = 1.8;
const OUT_LEVEL = 0.9;
/**
 * How far ahead notes are scheduled, and how often the scheduler wakes up. A generous lookahead rides out
 * main-thread jank on phones; nothing here needs a fast reaction, since fades are long and mute works on gain.
 */
const LOOKAHEAD = 0.5;
const TICK_MS = 40;

interface Engine {
  ctx: AudioContext;
  out: GainNode;
  pieces: Piece[];
  /** AudioContext time after which a fading piece stops scheduling notes. */
  stopAt: number[];
  timer: number;
}

/**
 * Plays one piece per chapter and cross-fades between them.
 * The pieces are generated with the Web Audio API (./score.ts): a lookahead scheduler queues
 * each 16th note a moment before it is due, so timing stays tight even when the main thread is busy.
 */
export function useSoundtrack(tracks: Track[]) {
  const engineRef = useRef<Engine | null>(null);
  const activeRef = useRef(-1);
  const mutedRef = useRef(false);
  const suspendTimer = useRef(0);
  const [active, setActive] = useState(-1);
  const [muted, setMuted] = useState(false);
  const [enabled, setEnabled] = useState(false);

  // Close everything down when the wrap unmounts.
  useEffect(
    () => () => {
      const engine = engineRef.current;
      window.clearTimeout(suspendTimer.current);
      if (!engine) return;
      window.clearInterval(engine.timer);
      engine.ctx.close().catch(() => {});
      engineRef.current = null;
    },
    [],
  );

  // Pause the music while the tab is hidden; pick it back up when it returns.
  useEffect(() => {
    const onVisibility = () => {
      const engine = engineRef.current;
      if (!engine) return;
      if (document.hidden) engine.ctx.suspend().catch(() => {});
      else if (!mutedRef.current) engine.ctx.resume().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const play = useCallback((index: number) => {
    const engine = engineRef.current;
    if (!engine || index === activeRef.current || !engine.pieces[index]) return;
    const { ctx, pieces, stopAt } = engine;
    const now = ctx.currentTime;
    const previous = activeRef.current;
    activeRef.current = index;
    setActive(index);

    if (pieces[previous]) {
      const bus = pieces[previous].bus.gain;
      bus.cancelScheduledValues(now);
      bus.setValueAtTime(bus.value, now);
      bus.linearRampToValueAtTime(0, now + FADE_SECONDS);
      stopAt[previous] = now + FADE_SECONDS + 0.1;
    }

    const next = pieces[index];
    stopAt[index] = Infinity;
    if (!next.running) next.start(now + 0.06);
    const bus = next.bus.gain;
    bus.cancelScheduledValues(now);
    bus.setValueAtTime(bus.value, now);
    bus.linearRampToValueAtTime(1, now + (pieces[previous] ? FADE_SECONDS : 1.2));
  }, []);

  /** Must be called from a click: browsers only allow audio to start from a user gesture. */
  const start = useCallback(
    (index = 0) => {
      if (!engineRef.current) {
        const AudioCtx: typeof AudioContext | undefined =
          window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        // Let iOS play through the silent switch, like a music app would.
        const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
        if (session) {
          try {
            session.type = 'playback';
          } catch {
            // Not supported here; nothing to do.
          }
        }
        let ctx: AudioContext;
        try {
          ctx = new AudioCtx({ latencyHint: 'playback' });
        } catch {
          ctx = new AudioCtx();
        }
        const { pieces, out } = buildGraph(
          ctx,
          tracks.map(t => t.id),
        );
        out.gain.value = mutedRef.current ? 0 : OUT_LEVEL;
        const engine: Engine = { ctx, out, pieces, stopAt: pieces.map(() => 0), timer: 0 };
        engine.timer = window.setInterval(() => {
          const now = ctx.currentTime;
          pieces.forEach((piece, i) => {
            if (!piece.running) return;
            if (now > engine.stopAt[i]) piece.running = false;
            else piece.schedule(now + LOOKAHEAD, now);
          });
        }, TICK_MS);
        engineRef.current = engine;
      }
      engineRef.current.ctx.resume().catch(() => {});
      setEnabled(true);
      activeRef.current = -1;
      play(index);
    },
    [play, tracks],
  );

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    const engine = engineRef.current;
    if (!engine) return;
    const { ctx, out } = engine;
    window.clearTimeout(suspendTimer.current);
    if (next) {
      out.gain.cancelScheduledValues(ctx.currentTime);
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      // Once it's silent, stop the clock so muted music costs no battery.
      suspendTimer.current = window.setTimeout(() => {
        if (mutedRef.current) ctx.suspend().catch(() => {});
      }, 500);
    } else {
      ctx
        .resume()
        .catch(() => {})
        .then(() => {
          out.gain.cancelScheduledValues(ctx.currentTime);
          out.gain.setTargetAtTime(OUT_LEVEL, ctx.currentTime, 0.12);
        });
    }
  }, []);

  return { active, muted, enabled, start, play, toggleMute };
}
