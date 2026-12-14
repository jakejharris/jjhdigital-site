'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

export type ConceptStepIndex = 0 | 1 | 2;

export type ConceptAnimState = 'settled' | 'running' | 'paused' | 'offscreen' | 'reduced';

export type ConceptBeatMeta = {
  readonly label: string;
  readonly start: number;
  readonly end: number;
  readonly caption: string;
};

export type ConceptTimelineSpec = {
  readonly id: string;
  readonly figureNumber: number;
  readonly duration: number;
  readonly rest: number;
  readonly beats: readonly [ConceptBeatMeta, ConceptBeatMeta, ConceptBeatMeta];
  readonly figcaption: string;
  readonly ariaLabel: string;
};

export function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function lerp(a: number, b: number, u: number): number {
  return a + (b - a) * u;
}

export function easeOutCubic(u: number): number {
  const c = clamp01(u);
  const inv = 1 - c;
  return 1 - inv * inv * inv;
}

export function easeInOutCubic(u: number): number {
  const c = clamp01(u);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function segProgress(t: number, start: number, end: number): number {
  if (end <= start) return t >= end ? 1 : 0;
  return clamp01((t - start) / (end - start));
}

export function activeBeatForTime(
  t: number,
  beats: readonly [ConceptBeatMeta, ConceptBeatMeta, ConceptBeatMeta],
): ConceptStepIndex {
  if (t >= beats[2].start) return 2;
  if (t >= beats[1].start) return 1;
  return 0;
}

export type UseConceptTimelineResult = {
  figureRef: RefObject<HTMLElement | null>;
  t: number;
  activeStep: ConceptStepIndex;
  animState: ConceptAnimState;
  isNarrow: boolean | null;
  selectStep: (step: ConceptStepIndex) => void;
  togglePlayPause: () => void;
};

export function useConceptTimeline(spec: ConceptTimelineSpec): UseConceptTimelineResult {
  const figureRef = useRef<HTMLElement | null>(null);
  const [t, setT] = useState<number>(spec.rest);
  const [animState, setAnimState] = useState<ConceptAnimState>('settled');
  const [isNarrow, setIsNarrow] = useState<boolean | null>(null);

  const tRef = useRef<number>(spec.rest);
  const animStateRef = useRef<ConceptAnimState>('settled');
  const targetEndRef = useRef<number>(spec.rest);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);
  const hasAutoPlayedRef = useRef<boolean>(false);
  const isIntersectingRef = useRef<boolean>(false);
  const meetsAutoplayRatioRef = useRef<boolean>(false);
  const reducedMotionRef = useRef<boolean>(false);

  const setAnimStateSynced = useCallback((next: ConceptAnimState) => {
    animStateRef.current = next;
    setAnimState(next);
  }, []);

  const stopRaf = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastFrameRef.current = null;
  }, []);

  const startPlayback = useCallback(
    (fromTime: number, toTime: number) => {
      stopRaf();

      if (reducedMotionRef.current) {
        tRef.current = toTime;
        targetEndRef.current = toTime;
        setT(toTime);
        setAnimStateSynced('reduced');
        return;
      }

      if (typeof document !== 'undefined' && document.hidden) {
        tRef.current = fromTime;
        targetEndRef.current = toTime;
        setT(fromTime);
        setAnimStateSynced('offscreen');
        return;
      }

      tRef.current = fromTime;
      targetEndRef.current = toTime;
      setT(fromTime);
      setAnimStateSynced('running');

      const tick = (now: number) => {
        if (reducedMotionRef.current) {
          stopRaf();
          tRef.current = targetEndRef.current;
          setT(targetEndRef.current);
          setAnimStateSynced('reduced');
          return;
        }
        if (typeof document !== 'undefined' && document.hidden) {
          stopRaf();
          setAnimStateSynced('offscreen');
          return;
        }

        const prev = lastFrameRef.current;
        lastFrameRef.current = now;
        const dt = prev === null ? 0 : Math.min(Math.max((now - prev) / 1000, 0), 0.05);
        const nextT = tRef.current + dt;

        if (nextT >= targetEndRef.current) {
          stopRaf();
          tRef.current = targetEndRef.current;
          setT(targetEndRef.current);
          setAnimStateSynced('settled');
          return;
        }

        tRef.current = nextT;
        setT(nextT);
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    },
    [setAnimStateSynced, stopRaf],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const narrowMql = window.matchMedia('(max-width: 600px)');
    const updateNarrow = () => setIsNarrow(narrowMql.matches);
    updateNarrow();
    narrowMql.addEventListener?.('change', updateNarrow);

    const motionMql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncReduced = () => {
      reducedMotionRef.current = motionMql.matches;
      if (motionMql.matches) {
        stopRaf();
        const step = activeBeatForTime(tRef.current, spec.beats);
        const settledEnd = spec.beats[step].end;
        tRef.current = settledEnd;
        targetEndRef.current = settledEnd;
        setT(settledEnd);
        setAnimStateSynced('reduced');
      } else if (animStateRef.current === 'reduced') {
        setAnimStateSynced('settled');
      }
    };
    syncReduced();
    motionMql.addEventListener?.('change', syncReduced);

    const tryAutoplayOrResume = () => {
      if (document.hidden || reducedMotionRef.current) return;
      if (!hasAutoPlayedRef.current) {
        if (meetsAutoplayRatioRef.current) {
          hasAutoPlayedRef.current = true;
          startPlayback(0, spec.rest);
        }
        return;
      }
      if (animStateRef.current === 'offscreen' && isIntersectingRef.current) {
        startPlayback(tRef.current, targetEndRef.current);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafRef.current !== null) {
          stopRaf();
          setAnimStateSynced('offscreen');
        }
      } else {
        tryAutoplayOrResume();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let observer: IntersectionObserver | null = null;
    const node = figureRef.current;
    if (node && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[entries.length - 1];
          if (!entry) return;
          isIntersectingRef.current = entry.isIntersecting;
          meetsAutoplayRatioRef.current = entry.isIntersecting && entry.intersectionRatio >= 0.35;

          if (entry.isIntersecting) {
            tryAutoplayOrResume();
          } else if (rafRef.current !== null) {
            stopRaf();
            setAnimStateSynced('offscreen');
          }
        },
        { threshold: [0, 0.35] },
      );
      observer.observe(node);
    }

    return () => {
      stopRaf();
      observer?.disconnect();
      narrowMql.removeEventListener?.('change', updateNarrow);
      motionMql.removeEventListener?.('change', syncReduced);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [setAnimStateSynced, spec.beats, spec.rest, startPlayback, stopRaf]);

  const selectStep = useCallback(
    (step: ConceptStepIndex) => {
      hasAutoPlayedRef.current = true;
      const beat = spec.beats[step];
      if (reducedMotionRef.current) {
        stopRaf();
        tRef.current = beat.end;
        targetEndRef.current = beat.end;
        setT(beat.end);
        setAnimStateSynced('reduced');
        return;
      }
      startPlayback(beat.start, beat.end);
    },
    [setAnimStateSynced, spec.beats, startPlayback, stopRaf],
  );

  const togglePlayPause = useCallback(() => {
    hasAutoPlayedRef.current = true;
    if (animStateRef.current === 'running') {
      stopRaf();
      setAnimStateSynced('paused');
      return;
    }
    if (reducedMotionRef.current) {
      stopRaf();
      tRef.current = spec.rest;
      targetEndRef.current = spec.rest;
      setT(spec.rest);
      setAnimStateSynced('reduced');
      return;
    }
    if (tRef.current >= spec.rest - 0.02) {
      startPlayback(0, spec.rest);
      return;
    }
    if (animStateRef.current === 'paused') {
      const target = targetEndRef.current > tRef.current + 0.02 ? targetEndRef.current : spec.rest;
      startPlayback(tRef.current, target);
      return;
    }
    startPlayback(tRef.current, spec.rest);
  }, [setAnimStateSynced, spec.rest, startPlayback, stopRaf]);

  const activeStep = activeBeatForTime(t, spec.beats);

  return {
    figureRef,
    t,
    activeStep,
    animState,
    isNarrow,
    selectStep,
    togglePlayPause,
  };
}
