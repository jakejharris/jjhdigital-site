'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import {
  buildBounceKeyframes,
  restingCubeTransform,
  selectBounceId,
  type BounceId,
} from '@/lib/die-physics';

// 3x3 grid slots (1..9) for crisp square pixel pips on each cube face.
// 7 pips is not a real die; it appears only on No. 217 (Gold foil).
const PIP_SLOTS: Record<number, readonly number[]> = {
  1: [5],
  2: [1, 9],
  3: [1, 5, 9],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
  7: [1, 3, 4, 5, 6, 7, 9],
};

const CUBE_FACES: readonly {
  side: 'front' | 'back' | 'right' | 'left' | 'top' | 'bottom';
  basePips: number;
}[] = [
  { side: 'front', basePips: 1 },
  { side: 'back', basePips: 6 },
  { side: 'right', basePips: 2 },
  { side: 'left', basePips: 5 },
  { side: 'top', basePips: 3 },
  { side: 'bottom', basePips: 4 },
];

export type DieProps = {
  pips: number;
  rollSignal?: number;
  bounceId?: BounceId;
  size?: number;
  onBounceStart?: (id: BounceId) => void;
};

const allowsMotion = () =>
  typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function Die({
  pips,
  rollSignal = 0,
  bounceId,
  size = 22,
  onBounceStart,
}: DieProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const cubeRef = useRef<HTMLSpanElement>(null);
  const shadowRef = useRef<HTMLSpanElement>(null);
  const prevRollRef = useRef(rollSignal);
  const prevPipsRef = useRef(pips);
  const lastBounceRef = useRef<BounceId | undefined>(undefined);
  const animGenRef = useRef(0);
  const cubeAnimRef = useRef<Animation | null>(null);
  const shadowAnimRef = useRef<Animation | null>(null);

  const half = size / 2;
  const isFoil = pips === 7;

  useEffect(() => {
    const didRoll = rollSignal !== prevRollRef.current;
    const fromPips = prevPipsRef.current;
    prevRollRef.current = rollSignal;
    prevPipsRef.current = pips;

    if (!didRoll) return;

    const root = rootRef.current;
    const cube = cubeRef.current;
    const shadow = shadowRef.current;
    if (!root || !cube || !shadow) return;

    // Cancel any in-flight roll so rapid spam-clicks relaunch cleanly mid-air.
    cubeAnimRef.current?.cancel();
    shadowAnimRef.current?.cancel();
    cubeAnimRef.current = null;
    shadowAnimRef.current = null;

    if (!allowsMotion() || typeof cube.animate !== 'function') {
      delete root.dataset.rolling;
      return;
    }

    const chosen = bounceId ?? selectBounceId(rollSignal, fromPips, pips, lastBounceRef.current);
    lastBounceRef.current = chosen;
    onBounceStart?.(chosen);

    const { cubeKeyframes, shadowKeyframes, duration } = buildBounceKeyframes(
      chosen,
      fromPips,
      pips,
      half,
    );

    const gen = ++animGenRef.current;
    root.dataset.rolling = 'true';
    root.dataset.bounce = chosen;

    const cubeAnim = cube.animate(cubeKeyframes, { duration, fill: 'none' });
    const shadowAnim = shadow.animate(shadowKeyframes, { duration, fill: 'none' });
    cubeAnimRef.current = cubeAnim;
    shadowAnimRef.current = shadowAnim;

    const settle = () => {
      if (animGenRef.current !== gen) return;
      cubeAnimRef.current = null;
      shadowAnimRef.current = null;
      delete root.dataset.rolling;
    };

    cubeAnim.addEventListener('finish', settle, { once: true });
    cubeAnim.addEventListener('cancel', settle, { once: true });
  }, [rollSignal, pips, bounceId, half, onBounceStart]);

  useEffect(() => () => {
    cubeAnimRef.current?.cancel();
    shadowAnimRef.current?.cancel();
  }, []);

  const vars = {
    '--die-size': `${size}px`,
    '--die-half': `${half}px`,
  } as CSSProperties;

  return (
    <span
      ref={rootRef}
      className="die"
      aria-hidden="true"
      data-pips={pips}
      data-roll={rollSignal}
      data-foil={isFoil ? 'true' : undefined}
      style={vars}
    >
      <span ref={shadowRef} className="die-shadow" />
      <span className="die-stage">
        <span className="die-hover-tilt">
          <span
            ref={cubeRef}
            className="die-cube"
            style={{ transform: restingCubeTransform(pips, half) }}
          >
            {CUBE_FACES.map(({ side, basePips }) => {
              const facePips = side === 'front' && isFoil ? 7 : basePips;
              const slots = PIP_SLOTS[facePips] ?? [];
              return (
                <span
                  key={side}
                  className={`die-face die-face-${side}`}
                  data-face={facePips}
                >
                  <span className="die-pip-grid">
                    {slots.map((slot) => (
                      <span
                        key={slot}
                        className="die-pip"
                        style={{
                          gridRow: Math.floor((slot - 1) / 3) + 1,
                          gridColumn: ((slot - 1) % 3) + 1,
                        }}
                      />
                    ))}
                  </span>
                </span>
              );
            })}
          </span>
        </span>
      </span>
    </span>
  );
}
