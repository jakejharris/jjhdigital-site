'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  createPixelMorph,
  sampleWordmark,
  type LiveSnapshot,
  type PixelMorph,
} from '@/components/pixel-morph';
import DecodeText from '@/components/papers/DecodeText';
import { useIsomorphicLayoutEffect } from '@/components/wordmark-shared';
import { DIE_ASCII_GLYPHS } from '@/lib/die-physics';
import {
  nextCyclicIndex,
  PAPER_FACES,
  PAPER_PIP_SLOTS,
  type PaperFaceSpec,
} from '@/lib/masthead-type';

const INITIAL_AUTO_DELAY_MS = 3400;
const AUTO_CYCLE_MS = 7400;

const PIP_BURST_VECTORS: readonly {
  dx: number;
  dy: number;
  size: number;
  tone: 'accent' | 'ink';
}[] = [
  { dx: 7, dy: -6, size: 3, tone: 'accent' },
  { dx: 10, dy: 2, size: 2, tone: 'ink' },
  { dx: -6, dy: -5, size: 2, tone: 'accent' },
  { dx: 5, dy: 7, size: 2, tone: 'ink' },
];

const PIP_ASCII_VECTORS: readonly {
  dx: number;
  dy: number;
  tone: 'accent' | 'ink';
}[] = [
  { dx: 11, dy: -8, tone: 'accent' },
  { dx: -9, dy: 7, tone: 'ink' },
];

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

type PapersMastheadProps = {
  displayFontClassName: string;
  bodyFontClassName: string;
};

export default function PapersMasthead({
  displayFontClassName,
  bodyFontClassName,
}: PapersMastheadProps) {
  const [faceIndex, setFaceIndex] = useState(0);
  const [transitionCount, setTransitionCount] = useState(0);
  const [announcement, setAnnouncement] = useState('');

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const typeRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pipStampRef = useRef<HTMLSpanElement>(null);
  const pipVoxelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const pipAsciiRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const pipAnimsRef = useRef<Animation[]>([]);

  const morphRef = useRef<PixelMorph | null>(null);
  const pendingSourceRef = useRef<LiveSnapshot | null>(null);
  const pressOriginRef = useRef<number | undefined>(undefined);
  const streakRef = useRef(0);
  const lastRollAtRef = useRef(0);
  const faceIndexRef = useRef(0);
  const rollSeqRef = useRef(0);

  const inViewRef = useRef(true);
  const hoveredRef = useRef(false);
  const focusedRef = useRef(false);
  const mountedRef = useRef(false);
  const fontsReadyRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const face: PaperFaceSpec = PAPER_FACES[faceIndex] ?? PAPER_FACES[0];

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const cancelPipBursts = useCallback(() => {
    for (const anim of pipAnimsRef.current) anim.cancel();
    pipAnimsRef.current = [];
  }, []);

  const playPipStampBurst = useCallback(
    (seq: number) => {
      cancelPipBursts();
      if (reducedMotionRef.current) return;
      const stamp = pipStampRef.current;
      if (!stamp || typeof stamp.animate !== 'function') return;

      const anims: Animation[] = [];
      const spinDir = seq % 2 === 0 ? 1 : -1;
      anims.push(
        stamp.animate(
          [
            { transform: 'translate3d(0, 0, 0) rotate(0deg)', offset: 0 },
            {
              transform: `translate3d(0, -3px, 0) rotate(${spinDir * 14}deg)`,
              offset: 0.28,
              easing: 'cubic-bezier(.22,.82,.36,1)',
            },
            {
              transform: `translate3d(0, 0.5px, 0) rotate(${spinDir * -4}deg)`,
              offset: 0.68,
              easing: 'ease-out',
            },
            { transform: 'translate3d(0, 0, 0) rotate(0deg)', offset: 1 },
          ],
          { duration: 420, fill: 'none' },
        ),
      );

      for (let i = 0; i < PIP_BURST_VECTORS.length; i++) {
        const node = pipVoxelRefs.current[i];
        const vec = PIP_BURST_VECTORS[i];
        if (!node || typeof node.animate !== 'function') continue;
        const flip = seq % 2 === 0 ? 1 : -1;
        const bx = Math.round(vec.dx * flip);
        const by = Math.round(vec.dy);
        node.style.width = `${vec.size}px`;
        node.style.height = `${vec.size}px`;
        node.dataset.tone = vec.tone;
        anims.push(
          node.animate(
            [
              { offset: 0, transform: 'translate3d(0px, 0px, 0px)', opacity: 0, easing: 'steps(1, end)' },
              { offset: 0.08, transform: 'translate3d(0px, 0px, 0px)', opacity: 1, easing: 'steps(1, end)' },
              { offset: 0.28, transform: `translate3d(${bx}px, ${by}px, 0px)`, opacity: 1, easing: 'steps(1, end)' },
              {
                offset: 0.56,
                transform: `translate3d(${Math.round(bx * 0.7)}px, ${Math.round(by * 1.15)}px, 0px)`,
                opacity: vec.tone === 'accent' ? 0.95 : 0.55,
                easing: 'steps(1, end)',
              },
              { offset: 0.82, transform: `translate3d(${Math.round(bx * 0.25)}px, ${Math.round(by * 0.25)}px, 0px)`, opacity: 0.5, easing: 'steps(1, end)' },
              { offset: 1, transform: 'translate3d(0px, 0px, 0px)', opacity: 0 },
            ],
            { duration: 380, fill: 'none' },
          ),
        );
      }

      for (let i = 0; i < PIP_ASCII_VECTORS.length; i++) {
        const node = pipAsciiRefs.current[i];
        const vec = PIP_ASCII_VECTORS[i];
        if (!node || typeof node.animate !== 'function') continue;
        const glyph = DIE_ASCII_GLYPHS[(seq * 5 + i * 3 + 1) % DIE_ASCII_GLYPHS.length];
        const flip = seq % 2 === 0 ? 1 : -1;
        const bx = Math.round(vec.dx * flip);
        const by = Math.round(vec.dy);
        node.textContent = glyph;
        node.dataset.tone = vec.tone;
        anims.push(
          node.animate(
            [
              { offset: 0, transform: 'translate3d(0px, 0px, 0px)', opacity: 0, easing: 'steps(1, end)' },
              { offset: 0.12, transform: `translate3d(${Math.round(bx * 0.6)}px, ${Math.round(by * 0.6)}px, 0px)`, opacity: 0.95, easing: 'steps(1, end)' },
              { offset: 0.42, transform: `translate3d(${bx}px, ${by}px, 0px)`, opacity: 0.9, easing: 'steps(1, end)' },
              { offset: 0.78, transform: `translate3d(${Math.round(bx * 0.3)}px, ${Math.round(by * 0.3)}px, 0px)`, opacity: 0.5, easing: 'steps(1, end)' },
              { offset: 1, transform: 'translate3d(0px, 0px, 0px)', opacity: 0 },
            ],
            { duration: 360, fill: 'none' },
          ),
        );
      }

      pipAnimsRef.current = anims;
    },
    [cancelPipBursts],
  );

  const scheduleNextRef = useRef<(delayMs: number) => void>(() => undefined);

  const advanceFace = useCallback(
    (source: 'auto' | 'user', clientX?: number) => {
      clearTimer();
      const nextIdx = nextCyclicIndex(faceIndexRef.current, PAPER_FACES.length);
      const nextFace = PAPER_FACES[nextIdx];
      const engine = morphRef.current;
      const canvas = canvasRef.current;
      const type = typeRef.current;

      if (!reducedMotionRef.current && engine && canvas && type) {
        engine.fit();
        pendingSourceRef.current = engine.running
          ? engine.capture()
          : { glyphs: sampleWordmark(type, canvas), ordered: true };
        const now = performance.now();
        if (source === 'user' && (engine.running || now - lastRollAtRef.current < 650)) {
          streakRef.current = Math.min(4, streakRef.current + 1);
        } else {
          streakRef.current = 0;
        }
        lastRollAtRef.current = now;
        pressOriginRef.current =
          clientX !== undefined ? clientX - canvas.getBoundingClientRect().left : undefined;
      } else {
        pendingSourceRef.current = null;
        pressOriginRef.current = undefined;
      }

      rollSeqRef.current += 1;
      faceIndexRef.current = nextIdx;
      setFaceIndex(nextIdx);
      setTransitionCount((count) => count + 1);

      if (source === 'user') {
        setAnnouncement(`Papers set in ${nextFace.label}, face ${nextFace.pips} of 6.`);
      }

      playPipStampBurst(rollSeqRef.current);

      if (reducedMotionRef.current) {
        return;
      }
      scheduleNextRef.current(AUTO_CYCLE_MS);
    },
    [clearTimer, playPipStampBurst],
  );

  const scheduleNext = useCallback(
    (delayMs: number) => {
      clearTimer();
      if (
        !mountedRef.current ||
        !fontsReadyRef.current ||
        reducedMotionRef.current ||
        !inViewRef.current ||
        hoveredRef.current ||
        focusedRef.current ||
        (typeof document !== 'undefined' && document.hidden)
      ) {
        return;
      }
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        if (
          !mountedRef.current ||
          reducedMotionRef.current ||
          !inViewRef.current ||
          hoveredRef.current ||
          focusedRef.current ||
          document.hidden
        ) {
          return;
        }
        advanceFace('auto');
      }, delayMs);
    },
    [advanceFace, clearTimer],
  );

  useEffect(() => {
    scheduleNextRef.current = scheduleNext;
  }, [scheduleNext]);

  // Fit width inside container so no typeface face ever overflows on 390px or at 200% zoom,
  // then launch the pixel morph if a face transition is pending.
  useIsomorphicLayoutEffect(() => {
    const type = typeRef.current;
    const trigger = triggerRef.current;
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!type || !trigger) return;

    let active = true;
    const fitWidth = () => {
      if (!active || !type || !trigger) return;
      const available = trigger.clientWidth;
      if (available <= 1) return;
      type.style.fontSize = '';
      let measured = type.getBoundingClientRect().width;
      let px = parseFloat(getComputedStyle(type).fontSize);
      while (measured > available && px > 12) {
        px = Math.max(12, Math.floor((px * (available - 1)) / measured));
        type.style.fontSize = `${px}px`;
        measured = type.getBoundingClientRect().width;
      }
    };

    fitWidth();

    const from = pendingSourceRef.current;
    pendingSourceRef.current = null;
    const originX = pressOriginRef.current;
    pressOriginRef.current = undefined;
    const engine = morphRef.current;

    if (from && engine && canvas && root && !reducedMotionRef.current) {
      engine.fit();
      const to = sampleWordmark(type, canvas);
      const computed = getComputedStyle(document.documentElement);
      const ink = computed.getPropertyValue('--homepage-ink').trim() || '#292722';
      const accent = computed.getPropertyValue('--homepage-accent').trim() || '#963e2c';
      root.dataset.morphing = 'true';
      engine.morph(
        from,
        to,
        { ink, accent },
        () => {
          streakRef.current = 0;
          delete root.dataset.morphing;
        },
        {
          streak: streakRef.current,
          originX,
          fromOrdered: from.ordered,
          toOrdered: true,
        },
      );
    } else if (root) {
      delete root.dataset.morphing;
    }

    let lastObservedWidth = trigger.clientWidth;
    const ro = new ResizeObserver(() => {
      if (!active) return;
      const nextWidth = trigger.clientWidth;
      if (nextWidth !== lastObservedWidth) {
        lastObservedWidth = nextWidth;
        if (morphRef.current?.running) {
          morphRef.current.stop();
          if (root) delete root.dataset.morphing;
        }
      }
      fitWidth();
    });
    ro.observe(trigger);
    return () => {
      active = false;
      ro.disconnect();
    };
  }, [faceIndex, transitionCount]);

  // Mount pixel morph engine, IntersectionObserver, visibilitychange, and reduced-motion listeners.
  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (canvas) {
      morphRef.current = createPixelMorph(canvas);
    }

    mountedRef.current = true;
    fontsReadyRef.current = false;
    reducedMotionRef.current = prefersReducedMotion();
    if (root) {
      root.dataset.ready = 'true';
    }

    let cancelled = false;
    void document.fonts.ready.then(() => {
      if (cancelled || !mountedRef.current) return;
      fontsReadyRef.current = true;
      scheduleNext(INITIAL_AUTO_DELAY_MS);
    });

    const onVisibilityChange = () => {
      if (cancelled || !mountedRef.current) return;
      if (document.hidden) {
        clearTimer();
        morphRef.current?.stop();
        cancelPipBursts();
        if (root) delete root.dataset.morphing;
      } else {
        scheduleNext(AUTO_CYCLE_MS);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let io: IntersectionObserver | null = null;
    if (root && typeof IntersectionObserver === 'function') {
      io = new IntersectionObserver(
        (entries) => {
          if (cancelled || !mountedRef.current) return;
          const visible = entries.some((entry) => entry.isIntersecting);
          inViewRef.current = visible;
          if (!visible) {
            clearTimer();
            morphRef.current?.stop();
            cancelPipBursts();
            delete root.dataset.morphing;
          } else {
            scheduleNext(AUTO_CYCLE_MS);
          }
        },
        { threshold: 0.15 },
      );
      io.observe(root);
    }

    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const onMotionChange = (event: MediaQueryListEvent) => {
      if (cancelled || !mountedRef.current) return;
      reducedMotionRef.current = event.matches;
      if (event.matches) {
        clearTimer();
        morphRef.current?.stop();
        cancelPipBursts();
        if (root) delete root.dataset.morphing;
      } else {
        scheduleNext(AUTO_CYCLE_MS);
      }
    };
    mq?.addEventListener('change', onMotionChange);

    return () => {
      cancelled = true;
      mountedRef.current = false;
      clearTimer();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      mq?.removeEventListener('change', onMotionChange);
      morphRef.current?.stop();
      morphRef.current = null;
      cancelPipBursts();
    };
  }, [cancelPipBursts, clearTimer, scheduleNext]);

  const activeFontClass = face.fontRole === 'display' ? displayFontClassName : bodyFontClassName;
  const typeStyle = {
    '--masthead-scale': String(face.scale),
    fontWeight: face.weight,
    letterSpacing: face.tracking,
  } as CSSProperties;
  const pips = PAPER_PIP_SLOTS[face.pips];

  return (
    <div
      ref={rootRef}
      className="editorial-masthead"
      data-testid="papers-masthead"
      data-face-index={face.index}
      data-face-id={face.id}
      data-pips={face.pips}
      onPointerEnter={() => {
        hoveredRef.current = true;
        clearTimer();
      }}
      onPointerLeave={() => {
        hoveredRef.current = false;
        scheduleNext(AUTO_CYCLE_MS);
      }}
    >
      <div className="editorial-masthead-stage">
        <h1 className="editorial-masthead-heading" aria-label="Papers">
          <button
            ref={triggerRef}
            type="button"
            className="editorial-masthead-trigger"
            aria-label="Papers, cycle editorial typeface"
            aria-describedby="papers-masthead-hint"
            onFocus={() => {
              focusedRef.current = true;
              clearTimer();
            }}
            onBlur={() => {
              focusedRef.current = false;
              scheduleNext(AUTO_CYCLE_MS);
            }}
            onClick={(event) => {
              if (event.detail > 0) event.currentTarget.blur();
              advanceFace('user', event.detail > 0 ? event.clientX : undefined);
            }}
          >
            <span
              ref={typeRef}
              className={`editorial-masthead-type ${activeFontClass}`}
              style={typeStyle}
            >
              Papers
            </span>
          </button>
        </h1>
        <canvas
          ref={canvasRef}
          className="editorial-masthead-canvas"
          aria-hidden="true"
        />
      </div>

      <div className="editorial-masthead-colophon" aria-hidden="true">
        <span className="pip-stamp-wrap">
          <span ref={pipStampRef} className="pip-stamp" data-pips={face.pips}>
            <span className="pip-stamp-grid">
              {pips.map((slot) => (
                <span
                  key={slot}
                  className="pip-stamp-dot"
                  style={{
                    gridRow: Math.floor((slot - 1) / 3) + 1,
                    gridColumn: ((slot - 1) % 3) + 1,
                  }}
                />
              ))}
            </span>
          </span>
          <span className="pip-stamp-burst">
            {PIP_BURST_VECTORS.map((_, idx) => (
              <span
                key={idx}
                ref={(el) => {
                  pipVoxelRefs.current[idx] = el;
                }}
                className="pip-stamp-voxel"
              />
            ))}
            {PIP_ASCII_VECTORS.map((_, idx) => (
              <span
                key={idx}
                ref={(el) => {
                  pipAsciiRefs.current[idx] = el;
                }}
                className="pip-stamp-ascii"
              />
            ))}
          </span>
        </span>
        <DecodeText
          text={`${face.code} · ${face.label}`}
          mode="control"
          trigger={transitionCount}
          className="editorial-masthead-caption"
        />
      </div>

      <span id="papers-masthead-hint" className="sr-only">
        Activate to re-set Papers in the next of six editorial typefaces.
      </span>
      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}
