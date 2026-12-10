'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import {
  buildAsciiBurstKeyframes,
  buildBounceKeyframes,
  buildVoxelBurstKeyframes,
  createBounceBag,
  createCornerBag,
  DIE_ASCII_BACK_COUNT,
  DIE_ASCII_FRONT_COUNT,
  DIE_VOXEL_COUNT,
  restingCubeTransform,
  selectBounceId,
  type BounceId,
  type DieCorner,
  type ShuffledBag,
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

const VOXEL_SLOTS = Array.from({ length: DIE_VOXEL_COUNT }, (_, index) => index);
const ASCII_BACK_SLOTS = Array.from({ length: DIE_ASCII_BACK_COUNT }, (_, index) => index);
const ASCII_FRONT_SLOTS = Array.from({ length: DIE_ASCII_FRONT_COUNT }, (_, index) => index);

export type DieProps = {
  pips: number;
  rollSignal?: number;
  bounceId?: BounceId;
  corruptCorner?: DieCorner;
  size?: number;
  stroke?: string;
  onBounceStart?: (id: BounceId) => void;
};

const allowsMotion = () =>
  typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function Die({
  pips,
  rollSignal = 0,
  bounceId,
  corruptCorner,
  size = 36,
  stroke,
  onBounceStart,
}: DieProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const cubeRef = useRef<HTMLSpanElement>(null);
  const shadowRef = useRef<HTMLSpanElement>(null);
  const voxelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const asciiBackRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const asciiFrontRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const prevRollRef = useRef(rollSignal);
  const prevPipsRef = useRef(pips);
  const lastBounceRef = useRef<BounceId | undefined>(undefined);
  const lastCornerRef = useRef<DieCorner | undefined>(undefined);
  const bounceBagRef = useRef<ShuffledBag<BounceId> | null>(null);
  const cornerBagRef = useRef<ShuffledBag<DieCorner> | null>(null);
  const animGenRef = useRef(0);
  const cubeAnimRef = useRef<Animation | null>(null);
  const shadowAnimRef = useRef<Animation | null>(null);
  const voxelAnimsRef = useRef<Animation[]>([]);
  const asciiAnimsRef = useRef<Animation[]>([]);

  const half = size / 2;
  const isFoil = pips === 7;

  const cancelBursts = () => {
    for (const anim of voxelAnimsRef.current) anim.cancel();
    voxelAnimsRef.current = [];
    for (const anim of asciiAnimsRef.current) anim.cancel();
    asciiAnimsRef.current = [];
  };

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

    // Capture any in-flight mid-air pose before canceling so rapid rerolls
    // launch smoothly from where the cube actually is rather than snapping back.
    let startCubeTransform: string | null = null;
    let startShadowTransform: string | null = null;
    let startShadowOpacity: number | null = null;
    if (cubeAnimRef.current?.playState === 'running') {
      const cubeStyle = getComputedStyle(cube);
      if (cubeStyle.transform && cubeStyle.transform !== 'none') {
        startCubeTransform = cubeStyle.transform;
      }
      const shadowStyle = getComputedStyle(shadow);
      if (shadowStyle.transform && shadowStyle.transform !== 'none') {
        startShadowTransform = shadowStyle.transform;
      }
      const parsedOpacity = Number.parseFloat(shadowStyle.opacity);
      if (Number.isFinite(parsedOpacity)) {
        startShadowOpacity = parsedOpacity;
      }
    }

    cubeAnimRef.current?.cancel();
    shadowAnimRef.current?.cancel();
    cancelBursts();
    cubeAnimRef.current = null;
    shadowAnimRef.current = null;

    if (!allowsMotion() || typeof cube.animate !== 'function') {
      delete root.dataset.rolling;
      return;
    }

    const bounceBag = (bounceBagRef.current ??= createBounceBag());
    const cornerBag = (cornerBagRef.current ??= createCornerBag());

    const chosen = bounceId ?? selectBounceId(rollSignal, fromPips, pips, lastBounceRef.current, bounceBag);
    const corner = corruptCorner ?? cornerBag.next(lastCornerRef.current);
    lastBounceRef.current = chosen;
    lastCornerRef.current = corner;
    onBounceStart?.(chosen);

    const { cubeKeyframes, shadowKeyframes, duration } = buildBounceKeyframes(
      chosen,
      fromPips,
      pips,
      half,
    );

    if (startCubeTransform && cubeKeyframes.length > 0) {
      cubeKeyframes[0] = { ...cubeKeyframes[0], transform: startCubeTransform };
    }
    if (shadowKeyframes.length > 0) {
      if (startShadowTransform) {
        shadowKeyframes[0] = { ...shadowKeyframes[0], transform: startShadowTransform };
      }
      if (startShadowOpacity !== null) {
        shadowKeyframes[0] = { ...shadowKeyframes[0], opacity: startShadowOpacity };
      }
    }

    const gen = ++animGenRef.current;
    root.dataset.rolling = 'true';
    root.dataset.bounce = chosen;
    root.dataset.corruptCorner = corner;

    const cubeAnim = cube.animate(cubeKeyframes, { duration, fill: 'none' });
    const shadowAnim = shadow.animate(shadowKeyframes, { duration, fill: 'none' });
    cubeAnimRef.current = cubeAnim;
    shadowAnimRef.current = shadowAnim;

    const burst = buildVoxelBurstKeyframes(corner, size, duration, chosen);
    const activeVoxels: Animation[] = [];
    for (const spec of burst.voxels) {
      const node = voxelRefs.current[spec.index];
      if (!node || typeof node.animate !== 'function') continue;
      node.style.width = `${spec.size}px`;
      node.style.height = `${spec.size}px`;
      node.dataset.tone = spec.tone;
      activeVoxels.push(node.animate(spec.keyframes, { duration: burst.duration, fill: 'none' }));
    }
    voxelAnimsRef.current = activeVoxels;

    const asciiBurst = buildAsciiBurstKeyframes(corner, size, duration, chosen, rollSignal);
    const activeAscii: Animation[] = [];
    for (const spec of asciiBurst.chars) {
      const node = spec.layer === 'back'
        ? asciiBackRefs.current[spec.layerIndex]
        : asciiFrontRefs.current[spec.layerIndex];
      if (!node || typeof node.animate !== 'function') continue;
      node.textContent = spec.glyph;
      node.dataset.tone = spec.tone;
      activeAscii.push(node.animate(spec.keyframes, { duration: asciiBurst.duration, fill: 'none' }));
    }
    asciiAnimsRef.current = activeAscii;

    const settle = () => {
      if (animGenRef.current !== gen) return;
      cubeAnimRef.current = null;
      shadowAnimRef.current = null;
      cancelBursts();
      delete root.dataset.rolling;
    };

    cubeAnim.addEventListener('finish', settle, { once: true });
    cubeAnim.addEventListener('cancel', settle, { once: true });
  }, [rollSignal, pips, bounceId, corruptCorner, half, size, onBounceStart]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = (event: MediaQueryListEvent) => {
      if (!event.matches) return;
      animGenRef.current += 1;
      cubeAnimRef.current?.cancel();
      shadowAnimRef.current?.cancel();
      cancelBursts();
      cubeAnimRef.current = null;
      shadowAnimRef.current = null;
      if (rootRef.current) delete rootRef.current.dataset.rolling;
    };
    mq.addEventListener('change', onMotionChange);
    return () => {
      mq.removeEventListener('change', onMotionChange);
    };
  }, []);

  useEffect(() => () => {
    cubeAnimRef.current?.cancel();
    shadowAnimRef.current?.cancel();
    cancelBursts();
  }, []);

  const vars = {
    '--die-size': `${size}px`,
    '--die-half': `${half}px`,
    ...(stroke ? { '--die-stroke': stroke } : {}),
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
      <span className="die-ascii-back">
        {ASCII_BACK_SLOTS.map((index) => (
          <span
            key={index}
            ref={(el) => { asciiBackRefs.current[index] = el; }}
            className="die-ascii-char"
          />
        ))}
      </span>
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
      <span className="die-voxels">
        {VOXEL_SLOTS.map((index) => (
          <span
            key={index}
            ref={(el) => { voxelRefs.current[index] = el; }}
            className="die-voxel"
          />
        ))}
      </span>
      <span className="die-ascii-front">
        {ASCII_FRONT_SLOTS.map((index) => (
          <span
            key={index}
            ref={(el) => { asciiFrontRefs.current[index] = el; }}
            className="die-ascii-char"
          />
        ))}
      </span>
    </span>
  );
}
