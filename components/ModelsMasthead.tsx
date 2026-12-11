'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  createModelDecodeEngine,
  type ModelDecodeEngine,
} from '@/components/model-decode-canvas';
import { sampleWordmark, type GlyphLayout } from '@/components/pixel-morph';
import DecodeText from '@/components/papers/DecodeText';
import { useIsomorphicLayoutEffect } from '@/components/wordmark-shared';
import {
  MODEL_STATES,
  nextCyclicIndex,
  type ModelStateSpec,
} from '@/lib/masthead-type';

const INITIAL_AUTO_DELAY_MS = 3800;
const AUTO_CYCLE_MS = 8000;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

type ModelsMastheadProps = {
  displayFontClassName: string;
  bodyFontClassName: string;
};

export default function ModelsMasthead({
  displayFontClassName,
  bodyFontClassName,
}: ModelsMastheadProps) {
  const [stateIndex, setStateIndex] = useState(0);
  const [passCount, setPassCount] = useState(0);
  const [announcement, setAnnouncement] = useState('');

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const typeRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const matrixCellRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const matrixAnimsRef = useRef<Animation[]>([]);

  const engineRef = useRef<ModelDecodeEngine | null>(null);
  const pendingFromRef = useRef<GlyphLayout | null>(null);
  const stateIndexRef = useRef(0);
  const saltRef = useRef(0);

  const inViewRef = useRef(true);
  const hoveredRef = useRef(false);
  const focusedRef = useRef(false);
  const mountedRef = useRef(false);
  const fontsReadyRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentState: ModelStateSpec = MODEL_STATES[stateIndex] ?? MODEL_STATES[0];

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const cancelMatrixAnims = useCallback(() => {
    for (const anim of matrixAnimsRef.current) anim.cancel();
    matrixAnimsRef.current = [];
  }, []);

  // Brief stepped quantization flicker across the miniature 3x3 weight matrix emblem.
  const pulseWeightMatrix = useCallback(
    (nextState: ModelStateSpec) => {
      cancelMatrixAnims();
      if (reducedMotionRef.current) return;
      const anims: Animation[] = [];
      for (let i = 0; i < nextState.matrix.length; i++) {
        const node = matrixCellRefs.current[i];
        if (!node || typeof node.animate !== 'function') continue;
        const level = nextState.matrix[i];
        const delay = (i % 3) * 32 + Math.floor(i / 3) * 24;
        const midOpacity = level === 0 ? 0.35 : 1;
        anims.push(
          node.animate(
            [
              { offset: 0, transform: 'scale(0.5)', opacity: 0.25, easing: 'steps(1, end)' },
              { offset: 0.35, transform: 'scale(1.15)', opacity: midOpacity, easing: 'steps(1, end)' },
              { offset: 0.72, transform: 'scale(0.85)', opacity: level === 2 ? 1 : 0.75, easing: 'steps(1, end)' },
              { offset: 1, transform: 'scale(1)', opacity: 1 },
            ],
            { duration: 320, delay, fill: 'none' },
          ),
        );
      }
      matrixAnimsRef.current = anims;
    },
    [cancelMatrixAnims],
  );

  const scheduleNextRef = useRef<(delayMs: number) => void>(() => undefined);

  const advanceState = useCallback(
    (source: 'auto' | 'user') => {
      clearTimer();
      const nextIdx = nextCyclicIndex(stateIndexRef.current, MODEL_STATES.length);
      const nextState = MODEL_STATES[nextIdx];
      const engine = engineRef.current;
      const canvas = canvasRef.current;
      const type = typeRef.current;

      if (!reducedMotionRef.current && engine && canvas && type) {
        engine.fit();
        pendingFromRef.current = engine.running
          ? engine.capture()
          : sampleWordmark(type, canvas);
      } else {
        pendingFromRef.current = null;
      }

      saltRef.current += 1;
      stateIndexRef.current = nextIdx;
      setStateIndex(nextIdx);
      setPassCount((count) => count + 1);

      if (source === 'user') {
        setAnnouncement(`Models decoded in ${nextState.precision}, ${nextState.label}.`);
      }

      pulseWeightMatrix(nextState);

      if (reducedMotionRef.current) {
        return;
      }
      scheduleNextRef.current(AUTO_CYCLE_MS);
    },
    [clearTimer, pulseWeightMatrix],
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
        advanceState('auto');
      }, delayMs);
    },
    [advanceState, clearTimer],
  );

  useEffect(() => {
    scheduleNextRef.current = scheduleNext;
  }, [scheduleNext]);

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

    const from = pendingFromRef.current;
    pendingFromRef.current = null;
    const engine = engineRef.current;

    if (from && engine && canvas && root && !reducedMotionRef.current) {
      engine.fit();
      const to = sampleWordmark(type, canvas);
      const computed = getComputedStyle(document.documentElement);
      const ink = computed.getPropertyValue('--homepage-ink').trim() || '#292722';
      const accent = computed.getPropertyValue('--homepage-accent').trim() || '#963e2c';
      const bodyFamily = getComputedStyle(document.documentElement).fontFamily || 'sans-serif';
      root.dataset.sampling = 'true';
      engine.decode(
        from,
        to,
        {
          ink,
          accent,
          fontFamily: bodyFamily,
          quantPitch: currentState.quantPitch,
          salt: saltRef.current,
        },
        () => {
          delete root.dataset.sampling;
        },
      );
    } else if (root) {
      delete root.dataset.sampling;
    }

    let lastObservedWidth = trigger.clientWidth;
    const ro = new ResizeObserver(() => {
      if (!active) return;
      const nextWidth = trigger.clientWidth;
      if (nextWidth !== lastObservedWidth) {
        lastObservedWidth = nextWidth;
        if (engineRef.current?.running) {
          engineRef.current.stop();
          if (root) delete root.dataset.sampling;
        }
      }
      fitWidth();
    });
    ro.observe(trigger);
    return () => {
      active = false;
      ro.disconnect();
    };
  }, [stateIndex, passCount, currentState.quantPitch]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (canvas) {
      engineRef.current = createModelDecodeEngine(canvas);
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
        engineRef.current?.stop();
        cancelMatrixAnims();
        if (root) delete root.dataset.sampling;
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
            engineRef.current?.stop();
            cancelMatrixAnims();
            delete root.dataset.sampling;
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
        engineRef.current?.stop();
        cancelMatrixAnims();
        if (root) delete root.dataset.sampling;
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
      engineRef.current?.stop();
      engineRef.current = null;
      cancelMatrixAnims();
    };
  }, [cancelMatrixAnims, clearTimer, scheduleNext]);

  const activeFontClass =
    currentState.fontRole === 'display' ? displayFontClassName : bodyFontClassName;
  const typeStyle = {
    '--masthead-scale': String(currentState.scale),
    fontWeight: currentState.weight,
    letterSpacing: currentState.tracking,
  } as CSSProperties;

  return (
    <div
      ref={rootRef}
      className="editorial-masthead models-masthead"
      data-testid="models-masthead"
      data-state-index={currentState.index}
      data-state-id={currentState.id}
      data-precision={currentState.precision}
      onPointerEnter={() => {
        hoveredRef.current = true;
        clearTimer();
      }}
      onPointerLeave={() => {
        hoveredRef.current = false;
        scheduleNext(AUTO_CYCLE_MS);
      }}
    >
      <div className="editorial-masthead-stage models-masthead-stage">
        <h1 className="editorial-masthead-heading" aria-label="Models">
          <button
            ref={triggerRef}
            type="button"
            className="editorial-masthead-trigger"
            aria-label="Models, sample next quantization state"
            aria-describedby="models-masthead-hint"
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
              advanceState('user');
            }}
          >
            <span
              ref={typeRef}
              className={`editorial-masthead-type models-masthead-type ${activeFontClass}`}
              style={typeStyle}
            >
              Models
            </span>
          </button>
        </h1>
        <canvas
          ref={canvasRef}
          className="editorial-masthead-canvas models-masthead-canvas"
          aria-hidden="true"
        />
      </div>

      <div className="editorial-masthead-colophon" aria-hidden="true">
        <span className="weight-matrix-stamp" data-precision={currentState.precision}>
          {currentState.matrix.map((level, idx) => (
            <span
              key={idx}
              ref={(el) => {
                matrixCellRefs.current[idx] = el;
              }}
              className="weight-matrix-cell"
              data-level={level}
            />
          ))}
        </span>
        <DecodeText
          text={`${currentState.precision} · ${currentState.label}`}
          mode="metric"
          trigger={passCount}
          className="editorial-masthead-caption"
        />
      </div>

      <span id="models-masthead-hint" className="sr-only">
        Activate to run an autoregressive quantization pass across six model states.
      </span>
      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}
