'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import DecodeText from './DecodeText';
import styles from './MechanismDiagram.module.css';

type StageId = 'mass-store' | 'phase-readout' | 'atoms-replay';
type AnimState = 'running' | 'paused' | 'offscreen' | 'reduced' | 'settled';

type StageMeta = {
  id: StageId;
  index: string;
  label: string;
  headline: string;
  caption: string;
  metrics: readonly { label: string; value: string }[];
};

const STAGES: readonly StageMeta[] = [
  {
    id: 'mass-store',
    index: '01',
    label: 'RHT-Q4 Leader Store',
    headline: 'Pack 4-bit real-token leaders with conserved counts inside one per-session cap',
    caption:
      'Layer 0 stays in BF16 (TurboQuant Layer-0 vs later-layers 6.4x logit MAE audit) with later leaders in 4-bit RHT-Q4. Each configured per-session cap covers KV, scales, metadata, stats, and log (process overhead, snapshots, scratch, and peak VRAM remain separate). Default bias log(1 + (n - 1) exp(beta)) uses document-only beta frozen before questions; +log(n_i) below is the beta=0 illustration.',
    metrics: [
      { label: 'Configured Cap (4K / 16K)', value: '15% / 12.5% (8x) cap' },
      { label: 'Layer 0 / Later Leaders', value: 'BF16 / RHT-Q4 (6.4x audit)' },
      { label: 'Retrained Parameters', value: '0 (weight-frozen)' },
    ],
  },
  {
    id: 'phase-readout',
    index: '02',
    label: 'Count-Only Reallocation',
    headline: 'Drop 44 B/slot phase metadata for ~7% more standard-layer slots, or fit 2-param CF-Phase',
    caption:
      'Across four validation documents, count-only readout achieved 88.8% of CF-Phase output-L2 reduction over log n, letting CF-Count-Realloc reallocate 44 B/slot phase metadata into ~7% more standard-layer slots. CF-Phase fits two document-only parameters frozen before questions via quenched Fenton-Wilkinson + 4-band Bessel calibration. Vector amplitude (0.84) and band bars below are illustrative.',
    metrics: [
      { label: '16K No-Replay (H5, N=64)', value: '+17.9 pp vs H2O-Q4 (Holm p=0.00006)' },
      { label: '4-Doc Val Output-L2', value: '88.8% of CF-Phase vs log n' },
      { label: 'Query Leakage', value: 'Zero (doc-only beta frozen)' },
    ],
  },
  {
    id: 'atoms-replay',
    index: '03',
    label: 'Transactional Replay',
    headline: 'Fold victims first, re-encode verbatim spans, and debit eligible donors',
    caption:
      'Covering L tokens in the replay log costs 3L + 16 bytes (O(L)); a fixed-size ring bounds bytes by dropping older coverage inside the per-session cap. Re-encoded singletons fold victims first and debit eligible donors under K <= M - P - U and K <= M - 1: counts balance exactly, while ancestry and attention mass are approximate.',
    metrics: [
      { label: 'Log Cost (L Tokens)', value: '3L + 16 B, O(L) (fixed ring)' },
      { label: 'Swap Invariants', value: 'K <= M - P - U, K <= M - 1' },
      { label: 'Conservation Scope', value: 'Exact counts; approx mass' },
    ],
  },
];

type Point = { x: number; y: number };

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - (1 - c) ** 3;
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - ((-2 * c + 2) ** 3) / 2;
}

function evalCubicBezier(p0: Point, p1: Point, p2: Point, p3: Point, u: number): Point {
  const t = clamp01(u);
  const inv = 1 - t;
  const inv2 = inv * inv;
  const t2 = t * t;
  return {
    x: inv2 * inv * p0.x + 3 * inv2 * t * p1.x + 3 * inv * t2 * p2.x + t2 * t * p3.x,
    y: inv2 * inv * p0.y + 3 * inv2 * t * p1.y + 3 * inv * t2 * p2.y + t2 * t * p3.y,
  };
}

function cubicPath(p0: Point, p1: Point, p2: Point, p3: Point): string {
  return `M ${p0.x} ${p0.y} C ${p1.x} ${p1.y}, ${p2.x} ${p2.y}, ${p3.x} ${p3.y}`;
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mql.matches);
    sync();
    mql.addEventListener('change', sync);
    return () => mql.removeEventListener('change', sync);
  }, []);

  return reduced;
}

function useMechanismClock(
  sectionRef: RefObject<HTMLElement | null>,
  hydrated: boolean,
  paused: boolean,
  reducedMotion: boolean,
  resetKey: number,
): { elapsedMs: number; animState: AnimState } {
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [elapsedMs, setElapsedMs] = useState(0);
  const elapsedRef = useRef(0);

  useEffect(() => {
    elapsedRef.current = 0;
    setElapsedMs(0);
  }, [resetKey]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [sectionRef]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => setTabVisible(!document.hidden);
    onVis();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const animState: AnimState = !hydrated
    ? 'settled'
    : reducedMotion
      ? 'reduced'
      : paused
        ? 'paused'
        : !inView || !tabVisible
          ? 'offscreen'
          : 'running';

  useEffect(() => {
    if (animState !== 'running') return;
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(50, Math.max(0, now - last));
      last = now;
      elapsedRef.current += dt;
      setElapsedMs(elapsedRef.current);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [animState]);

  return { elapsedMs, animState };
}

function useSmoothScalar(target: number, durationMs: number, reducedMotion: boolean): number {
  const [value, setValue] = useState(target);
  const valueRef = useRef(target);

  useEffect(() => {
    if (reducedMotion || Math.abs(valueRef.current - target) < 0.001) {
      valueRef.current = target;
      setValue(target);
      return;
    }

    let rafId = 0;
    const startVal = valueRef.current;
    const startTime = performance.now();

    const step = (now: number) => {
      const t = clamp01((now - startTime) / durationMs);
      const next = startVal + (target - startVal) * easeOutCubic(t);
      valueRef.current = next;
      setValue(next);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        valueRef.current = target;
        setValue(target);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs, reducedMotion]);

  return value;
}

function DraftingGrid() {
  return (
    <g aria-hidden="true">
      {/* Subtle architectural drafting grid */}
      {[190, 380, 570].map((x) => (
        <line key={`vx-${x}`} x1={x} y1="8" x2={x} y2="308" className={styles.gridLine} />
      ))}
      {[104, 210].map((y) => (
        <line key={`hy-${y}`} x1="8" y1={y} x2="752" y2={y} className={styles.gridLine} />
      ))}
      {/* Corner registration marks */}
      <path d="M 8 16 V 8 H 16" fill="none" className={styles.regMark} />
      <path d="M 744 8 H 752 V 16" fill="none" className={styles.regMark} />
      <path d="M 8 300 V 308 H 16" fill="none" className={styles.regMark} />
      <path d="M 744 308 H 752 V 300" fill="none" className={styles.regMark} />
    </g>
  );
}

type MechanismDiagramProps = {
  headingClassName?: string;
};

export default function MechanismDiagram({ headingClassName }: MechanismDiagramProps) {
  const [stageIndex, setStageIndex] = useState(0);
  const [switchTick, setSwitchTick] = useState(0);
  const [phaseMode, setPhaseMode] = useState<'cf2' | 'naive'>('cf2');
  const [replayActive, setReplayActive] = useState(true);
  const [paused, setPaused] = useState(false);
  const [cycleResetKey, setCycleResetKey] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [hoveredGroup, setHoveredGroup] = useState<number | null>(null);
  const [pinnedGroup, setPinnedGroup] = useState<number | null>(null);

  const sectionRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    setHydrated(true);
  }, []);

  const settled = !hydrated || reducedMotion;
  const { elapsedMs, animState } = useMechanismClock(
    sectionRef,
    hydrated,
    paused,
    reducedMotion,
    cycleResetKey,
  );

  const activeStage = STAGES[stageIndex];

  const toggleMassGroup = useCallback((group: number) => {
    setPinnedGroup((prev) => {
      const next = prev === group ? null : group;
      if (next === null) setHoveredGroup(null);
      return next;
    });
  }, []);

  const selectStage = useCallback((nextIndex: number, focusTab = false) => {
    setStageIndex(nextIndex);
    setSwitchTick((t) => t + 1);
    setCycleResetKey((k) => k + 1);
    setHoveredGroup(null);
    setPinnedGroup(null);
    const tab = tabRefs.current[nextIndex];
    if (tab) {
      if (focusTab) tab.focus();
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      tab.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        inline: 'nearest',
        block: 'nearest',
      });
    }
  }, []);

  const handleToggleReplay = useCallback((next: boolean) => {
    setReplayActive(next);
    if (next) {
      setCycleResetKey((k) => k + 1);
    }
  }, []);

  const handleReplayCycle = useCallback(() => {
    setCycleResetKey((k) => k + 1);
    if (!reducedMotion && paused) {
      setPaused(false);
    }
  }, [paused, reducedMotion]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
      let next: number | null = null;
      if (event.key === 'ArrowRight') next = (index + 1) % STAGES.length;
      else if (event.key === 'ArrowLeft') next = (index - 1 + STAGES.length) % STAGES.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = STAGES.length - 1;
      if (next !== null) {
        event.preventDefault();
        selectStage(next, true);
      }
    },
    [selectStage],
  );

  return (
    <section
      ref={sectionRef}
      className="mechanism-section"
      aria-labelledby="mechanism-heading"
      data-testid="mechanism-diagram"
      data-anim-state={animState}
      data-stage-active={activeStage.id}
    >
      <div className="paper-section-head">
        <h2
          id="mechanism-heading"
          className={
            headingClassName ? `paper-section-title ${headingClassName}` : 'paper-section-title'
          }
        >
          How Context Folding works
        </h2>
        <p className="paper-section-note">
          Three weight-frozen mechanisms inside a configured per-session cap (KV, scales, metadata,
          stats, and log; process overhead, snapshots, scratch, and peak VRAM separate).
        </p>
      </div>

      <div className="mechanism-tablist" role="tablist" aria-label="Context Folding mechanism stages">
        {STAGES.map((stage, idx) => {
          const isActive = idx === stageIndex;
          return (
            <button
              key={stage.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              data-stage={stage.id}
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              className={isActive ? 'specimen-btn is-active' : 'specimen-btn'}
              onClick={() => selectStage(idx)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
            >
              <span className="mechanism-step-num" aria-hidden="true">
                {stage.index}
              </span>
              <DecodeText
                text={stage.label}
                mode="control"
                trigger={isActive ? switchTick : 0}
              />
            </button>
          );
        })}
      </div>

      <div className={`mechanism-plate ${styles.plateViewport}`} role="tabpanel" aria-label={activeStage.label}>
        <div className="mechanism-plate-head">
          <div>
            <h3 className="mechanism-headline">{activeStage.headline}</h3>
            <p className="mechanism-caption">{activeStage.caption}</p>
          </div>

          <div className={styles.controlsCluster}>
            {activeStage.id === 'phase-readout' && (
              <div className="mechanism-toggle" role="group" aria-label="Compare phase handling">
                <button
                  type="button"
                  data-testid="phase-mode-cf2"
                  aria-pressed={phaseMode === 'cf2'}
                  className={phaseMode === 'cf2' ? 'specimen-btn is-active' : 'specimen-btn'}
                  onClick={() => setPhaseMode('cf2')}
                >
                  CF-Phase RoPE
                </button>
                <button
                  type="button"
                  data-testid="phase-mode-naive"
                  aria-pressed={phaseMode === 'naive'}
                  className={phaseMode === 'naive' ? 'specimen-btn is-active' : 'specimen-btn'}
                  onClick={() => setPhaseMode('naive')}
                >
                  Naive Cosine
                </button>
              </div>
            )}

            {activeStage.id === 'atoms-replay' && (
              <div className="mechanism-toggle" role="group" aria-label="Replay state">
                <button
                  type="button"
                  data-testid="replay-mode-on"
                  aria-pressed={replayActive}
                  className={replayActive ? 'specimen-btn is-active' : 'specimen-btn'}
                  onClick={() => handleToggleReplay(true)}
                >
                  Query Replay: On
                </button>
                <button
                  type="button"
                  data-testid="replay-mode-off"
                  aria-pressed={!replayActive}
                  className={!replayActive ? 'specimen-btn is-active' : 'specimen-btn'}
                  onClick={() => handleToggleReplay(false)}
                >
                  Folded Only
                </button>
              </div>
            )}

            <div className={styles.playbackGroup} role="group" aria-label="Diagram animation playback">
              <button
                type="button"
                data-testid="mechanism-play-pause"
                aria-pressed={paused}
                disabled={reducedMotion}
                className="specimen-btn"
                onClick={() => setPaused((p) => !p)}
                aria-label={
                  reducedMotion
                    ? 'Animation settled for reduced motion'
                    : paused
                      ? 'Play diagram animation'
                      : 'Pause diagram animation'
                }
              >
                <span className={styles.playbackGlyph} aria-hidden="true">
                  {reducedMotion ? (
                    <svg viewBox="0 0 10 10" width="10" height="10">
                      <rect x="2" y="2" width="6" height="6" fill="currentColor" />
                    </svg>
                  ) : paused ? (
                    <svg viewBox="0 0 10 10" width="10" height="10">
                      <polygon points="2,1 9,5 2,9" fill="currentColor" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 10 10" width="10" height="10">
                      <rect x="1.5" y="1.5" width="2.4" height="7" fill="currentColor" />
                      <rect x="6.1" y="1.5" width="2.4" height="7" fill="currentColor" />
                    </svg>
                  )}
                </span>
                <span>{reducedMotion ? 'Reduced' : paused ? 'Play' : 'Pause'}</span>
              </button>

              <button
                type="button"
                data-testid="mechanism-replay"
                disabled={reducedMotion}
                className="specimen-btn"
                onClick={handleReplayCycle}
                aria-label="Replay animation cycle"
              >
                <span className={styles.playbackGlyph} aria-hidden="true">
                  <svg viewBox="0 0 12 12" width="11" height="11" fill="none">
                    <path
                      d="M9.5 6A3.5 3.5 0 1 1 8.4 3.4"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="square"
                    />
                    <polygon points="8.2,1.2 10.6,4 7.2,4.4" fill="currentColor" />
                  </svg>
                </span>
                <span>Replay</span>
              </button>
            </div>
          </div>
        </div>

        <div className={`mechanism-canvas ${styles.canvasShell}`}>
          <div key={activeStage.id} className={styles.plateStage}>
            {activeStage.id === 'mass-store' && (
              <MassStoreSvg
                elapsedMs={elapsedMs}
                settled={settled}
                animState={animState}
                hoveredGroup={hoveredGroup}
                pinnedGroup={pinnedGroup}
                onHoverGroup={setHoveredGroup}
                onToggleGroup={toggleMassGroup}
              />
            )}
            {activeStage.id === 'phase-readout' && (
              <PhaseReadoutSvg
                mode={phaseMode}
                elapsedMs={elapsedMs}
                settled={settled}
                animState={animState}
              />
            )}
            {activeStage.id === 'atoms-replay' && (
              <AtomsReplaySvg
                replayActive={replayActive}
                elapsedMs={elapsedMs}
                settled={settled}
                animState={animState}
              />
            )}
          </div>
        </div>

        {activeStage.id === 'mass-store' && (
          <div
            className={styles.traceBar}
            role="group"
            aria-label="Trace Stage 01 mass store paths"
            data-testid="mass-trace-controls"
          >
            <span className={styles.traceBarLabel}>Trace path</span>
            {MASS_SLOTS.map((slot) => {
              const isPinned = pinnedGroup === slot.group;
              const btnClass = [
                'specimen-btn',
                styles.traceBarBtn,
                isPinned ? 'is-active' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  key={slot.tag}
                  type="button"
                  data-testid={`mass-trace-btn-${slot.group}`}
                  aria-pressed={isPinned}
                  aria-label={`Trace ${slot.tag} path, multiplicity n equals ${slot.finalN}, softmax bias ${slot.finalLogN}`}
                  className={btnClass}
                  onMouseEnter={() => setHoveredGroup(slot.group)}
                  onMouseLeave={() => setHoveredGroup(null)}
                  onClick={() => toggleMassGroup(slot.group)}
                >
                  {slot.accent && <span className={styles.traceDot} aria-hidden="true" />}
                  <span>
                    {slot.tag} · n={slot.finalN}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <dl className="mechanism-metrics">
          {activeStage.metrics.map((m) => (
            <div key={m.label} className="mechanism-metric">
              <dt>{m.label}</dt>
              <dd>{m.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

type StageSvgProps = {
  elapsedMs: number;
  settled: boolean;
  animState: AnimState;
};

type MassStoreSvgProps = StageSvgProps & {
  hoveredGroup: number | null;
  pinnedGroup: number | null;
  onHoverGroup: (group: number | null) => void;
  onToggleGroup: (group: number) => void;
};

type TokenStreamDef = {
  id: string;
  label: string;
  group: 0 | 1 | 2;
  y: number;
  p0: Point;
  p1: Point;
  p2: Point;
  p3: Point;
  tStart: number;
  tEnd: number;
};

const MASS_STREAMS: readonly TokenStreamDef[] = [
  {
    id: 't1',
    label: 't1',
    group: 0,
    y: 38,
    p0: { x: 104, y: 50 },
    p1: { x: 168, y: 50 },
    p2: { x: 186, y: 84 },
    p3: { x: 248, y: 84 },
    tStart: 0.02,
    tEnd: 0.24,
  },
  {
    id: 't2',
    label: 't2',
    group: 0,
    y: 68,
    p0: { x: 104, y: 80 },
    p1: { x: 168, y: 80 },
    p2: { x: 186, y: 84 },
    p3: { x: 248, y: 84 },
    tStart: 0.09,
    tEnd: 0.31,
  },
  {
    id: 't3',
    label: 't3',
    group: 0,
    y: 98,
    p0: { x: 104, y: 110 },
    p1: { x: 168, y: 110 },
    p2: { x: 186, y: 84 },
    p3: { x: 248, y: 84 },
    tStart: 0.16,
    tEnd: 0.38,
  },
  {
    id: 't4',
    label: 't4',
    group: 0,
    y: 128,
    p0: { x: 104, y: 140 },
    p1: { x: 168, y: 140 },
    p2: { x: 186, y: 84 },
    p3: { x: 248, y: 84 },
    tStart: 0.23,
    tEnd: 0.45,
  },
  {
    id: 'ID',
    label: 'ID',
    group: 1,
    y: 174,
    p0: { x: 104, y: 186 },
    p1: { x: 166, y: 186 },
    p2: { x: 192, y: 186 },
    p3: { x: 248, y: 186 },
    tStart: 0.28,
    tEnd: 0.5,
  },
  {
    id: 't6',
    label: 't6',
    group: 2,
    y: 218,
    p0: { x: 104, y: 230 },
    p1: { x: 168, y: 230 },
    p2: { x: 186, y: 250 },
    p3: { x: 248, y: 250 },
    tStart: 0.36,
    tEnd: 0.58,
  },
  {
    id: 't7',
    label: 't7',
    group: 2,
    y: 248,
    p0: { x: 104, y: 260 },
    p1: { x: 168, y: 260 },
    p2: { x: 186, y: 250 },
    p3: { x: 248, y: 250 },
    tStart: 0.44,
    tEnd: 0.66,
  },
];

const MASS_SLOTS = [
  {
    group: 0 as const,
    y: 60,
    baseN: 0,
    finalN: 4,
    finalLogN: '+1.39',
    tag: 'Cluster A',
    subtitle: 'INT4 K/V',
    accent: false,
    maxBarW: 134,
    traceText: 'Trace [Cluster A]: t1..t4 -> RHT-Q4 (n=4) -> beta=0 illustration +log(4) = +1.39 (default uses frozen beta)',
  },
  {
    group: 1 as const,
    y: 162,
    baseN: 0,
    finalN: 1,
    finalLogN: '+0.00',
    tag: 'Pinned Atom',
    subtitle: 'Exact KV',
    accent: true,
    maxBarW: 78,
    traceText: 'Trace [Pinned Atom]: ID bypasses merge -> exact KV (n=1) -> beta=0 illustration +log(1) = +0.00',
  },
  {
    group: 2 as const,
    y: 226,
    baseN: 5,
    finalN: 7,
    finalLogN: '+1.95',
    tag: 'Cluster B',
    subtitle: 'INT4 K/V',
    accent: false,
    maxBarW: 176,
    traceText: 'Trace [Cluster B]: t6, t7 + 5 prior -> RHT-Q4 (n=7) -> beta=0 illustration +log(7) = +1.95 (default uses frozen beta)',
  },
];

const MASS_CYCLE_MS = 5600;

function formatLogBias(n: number): string {
  if (n <= 1) return '+0.00';
  return `+${Math.log(n).toFixed(2)}`;
}

function MassStoreSvg({
  elapsedMs,
  settled,
  animState,
  hoveredGroup,
  pinnedGroup,
  onHoverGroup,
  onToggleGroup,
}: MassStoreSvgProps) {
  const activeGroup = hoveredGroup ?? pinnedGroup;

  const progress = settled ? 0.82 : (elapsedMs % MASS_CYCLE_MS) / MASS_CYCLE_MS;
  const resetDecay = !settled && progress > 0.93 ? 1 - easeInOutCubic((progress - 0.93) / 0.07) : 1;

  // Compute gate rotation energy whenever non-pinned packets traverse the RHT-Q4 column
  let gateEnergy = 0;
  if (settled) {
    gateEnergy = 1;
  } else {
    for (const st of MASS_STREAMS) {
      if (st.group === 1) continue;
      const u = (progress - st.tStart) / (st.tEnd - st.tStart);
      if (u > 0.25 && u < 0.72) {
        const dist = Math.abs(u - 0.48) / 0.24;
        gateEnergy = Math.max(gateEnergy, clamp01(1 - dist));
      }
    }
  }

  // 4-bar Hadamard outlier flattening spectrum inside the RHT-Q4 gate
  const rawHeights = [17, 4, 3, 5];
  const flatHeights = [8, 8, 8, 8];
  const specHeights = rawHeights.map((raw, i) => raw + (flatHeights[i] - raw) * easeOutCubic(gateEnergy));

  // Per-slot arrival state (renders exact settled totals on SSR/no-JS and reduced motion)
  const slotStates = MASS_SLOTS.map((slot) => {
    const groupStreams = MASS_STREAMS.filter((s) => s.group === slot.group);
    if (settled) {
      return {
        n: slot.finalN,
        biasLabel: slot.finalLogN,
        barW: slot.maxBarW,
        flash: 0,
        arrowPulse: -1,
      };
    }

    let arrivedCount = 0;
    let arrivalProgress = 0;
    let latestFlash = 0;
    let arrowPulse = -1;

    for (const s of groupStreams) {
      const u = (progress - s.tStart) / (s.tEnd - s.tStart);
      if (u >= 1) {
        arrivedCount += 1;
        arrivalProgress += 1;
        const sinceArrival = progress - s.tEnd;
        if (sinceArrival >= 0 && sinceArrival < 0.085) {
          latestFlash = Math.max(latestFlash, 1 - sinceArrival / 0.085);
          arrowPulse = Math.max(arrowPulse, clamp01(sinceArrival / 0.075));
        }
      } else if (u > 0.78) {
        arrivalProgress += easeOutCubic((u - 0.78) / 0.22) * 0.5;
      }
    }

    const frac = clamp01(arrivalProgress / groupStreams.length);
    const liveN = slot.baseN + arrivedCount;
    const minRatio = slot.baseN > 0 ? Math.log(slot.baseN) / Math.log(slot.finalN) : 0;
    const barRatio = (minRatio + (1 - minRatio) * easeOutCubic(frac)) * resetDecay;

    return {
      n: resetDecay < 0.25 ? slot.baseN : liveN,
      biasLabel: resetDecay < 0.25 ? formatLogBias(slot.baseN) : formatLogBias(liveN),
      barW: Math.max(slot.accent && arrivedCount > 0 ? 18 : 0, Math.round(slot.maxBarW * barRatio)),
      flash: latestFlash,
      arrowPulse,
    };
  });

  const footerMessage =
    activeGroup !== null
      ? MASS_SLOTS[activeGroup].traceText
      : 'Trace path below: +log(n_i) is beta=0 illustration; default bias log(1+(n-1)exp(beta)) uses doc-only beta.';

  return (
    <svg
      viewBox="0 0 760 316"
      className={`mechanism-svg ${styles.draftingSvg}`}
      role="img"
      data-testid="mass-store-svg"
      data-anim-state={animState}
      data-highlighted-group={activeGroup === null ? 'none' : String(activeGroup)}
      aria-label="Animated diagram showing BF16 KV tokens rotated through RHT-Q4 into 4-bit slots with integer count n_i and beta=0 illustration +log(n_i) softmax bias"
    >
      <DraftingGrid />

      {/* Column kickers */}
      <text x="20" y="20" className="msvg-kicker">
        1. BF16 KV STREAM
      </text>
      <text x="248" y="20" className="msvg-kicker">
        2. RHT-Q4 PACK (SESSION CAP)
      </text>
      <text x="538" y="20" className="msvg-kicker">
        3. +LOG(N_I) (BETA=0 ILLUST.)
      </text>

      {/* RHT-Q4 vertical instrument gate housing */}
      <rect x="146" y="36" width="68" height="238" className={styles.gateFrame} />

      {/* Bezier connector curves grouped by slot */}
      {MASS_SLOTS.map((slot) => {
        const isDim = activeGroup !== null && activeGroup !== slot.group;
        const isActive = activeGroup === slot.group;
        const streams = MASS_STREAMS.filter((s) => s.group === slot.group);
        return (
          <g
            key={`paths-${slot.group}`}
            className={isDim ? styles.isDimmed : styles.isHighlighted}
          >
            {streams.map((st) => (
              <path
                key={st.id}
                d={cubicPath(st.p0, st.p1, st.p2, st.p3)}
                className={
                  slot.accent
                    ? isActive
                      ? `${styles.streamPath} ${styles.streamPathAccentActive}`
                      : `${styles.streamPath} ${styles.streamPathAccent}`
                    : isActive
                      ? `${styles.streamPath} ${styles.streamPathActive}`
                      : styles.streamPath
                }
              />
            ))}
          </g>
        );
      })}

      {/* Animated traveling token packets along exact Bezier curves (rendered behind RHT-Q4 gate housing) */}
      {!settled &&
        MASS_STREAMS.map((st) => {
          const u = (progress - st.tStart) / (st.tEnd - st.tStart);
          if (u <= 0 || u >= 1) return null;
          const easedU = easeInOutCubic(u);
          const pos = evalCubicBezier(st.p0, st.p1, st.p2, st.p3, easedU);
          const isPinned = st.group === 1;
          const isDim = activeGroup !== null && activeGroup !== st.group;
          // Before RHT-Q4 (u < 0.48), packet is taller BF16 bar; after RHT-Q4, compact INT4 square
          const afterGate = !isPinned && easedU > 0.48;
          const w = isPinned ? 8 : afterGate ? 7 : 6;
          const h = isPinned ? 8 : afterGate ? 7 : 11;
          return (
            <rect
              key={`pkt-${st.id}`}
              data-testid={`mass-packet-${st.id}`}
              x={pos.x - w / 2}
              y={pos.y - h / 2}
              width={w}
              height={h}
              className={`${isPinned ? styles.packetAccent : styles.packet} ${
                isDim ? styles.isDimmed : ''
              }`}
            />
          );
        })}

      {/* RHT-Q4 rotation badge with live Hadamard outlier-flattening spectrum */}
      <g
        data-testid="rht-gate"
        data-gate-active={gateEnergy > 0.25 ? 'true' : 'false'}
        className={activeGroup === 1 ? styles.isDimmed : undefined}
      >
        <rect
          x="146"
          y="108"
          width="68"
          height="52"
          className={
            gateEnergy > 0.32 ? `${styles.gateCore} ${styles.gateCoreActive}` : styles.gateCore
          }
        />
        <text x="180" y="124" textAnchor="middle" className="msvg-mono-strong">
          RHT-Q4
        </text>
        {specHeights.map((h, idx) => (
          <rect
            key={`hbar-${idx}`}
            x={156 + idx * 13}
            y={152 - h}
            width="9"
            height={h}
            className={gateEnergy > 0.32 ? styles.hadamardBarActive : styles.hadamardBar}
          />
        ))}
      </g>

      {/* Pinned ID bypass callout below the ID horizontal stream */}
      <g className={activeGroup !== null && activeGroup !== 1 ? styles.isDimmed : undefined}>
        <rect x="155" y="196" width="50" height="16" className={styles.bypassPill} />
        <text x="180" y="207" textAnchor="middle" className={styles.bypassText}>
          BYPASS
        </text>
      </g>

      {/* Input token boxes (desktop pointer-fine hover/click; mobile uses >=44px HTML Trace path buttons) */}
      {MASS_STREAMS.map((tok) => {
        const u = (progress - tok.tStart) / (tok.tEnd - tok.tStart);
        const launching = !settled && u > -0.04 && u < 0.16;
        const isAccent = tok.group === 1;
        const isDim = activeGroup !== null && activeGroup !== tok.group;
        const boxClass = isAccent
          ? launching
            ? `${styles.tokenBox} ${styles.tokenBoxAccentPulse}`
            : `${styles.tokenBox} ${styles.tokenBoxAccent}`
          : launching
            ? `${styles.tokenBox} ${styles.tokenBoxPulse}`
            : styles.tokenBox;

        return (
          <g
            key={tok.id}
            data-testid={`mass-token-${tok.id}`}
            data-group={tok.group}
            className={`${styles.interactiveGroup} ${isDim ? styles.isDimmed : styles.isHighlighted}`}
            onMouseEnter={() => onHoverGroup(tok.group)}
            onMouseLeave={() => onHoverGroup(null)}
            onClick={() => onToggleGroup(tok.group)}
          >
            <rect x="20" y={tok.y} width="84" height="24" className={boxClass} />
            <text x="30" y={tok.y + 16} className="msvg-mono">
              {tok.label} · BF16
            </text>
          </g>
        );
      })}

      {/* Packed mass store slots + Boltzmann softmax bias bars (non-focusable visual layer; keyboard/touch use HTML Trace path buttons) */}
      {MASS_SLOTS.map((slot, idx) => {
        const state = slotStates[idx];
        const isDim = activeGroup !== null && activeGroup !== slot.group;
        const isHighlighted = activeGroup === slot.group;
        const centerY = slot.y + 24;
        const slotClass = slot.accent
          ? `${styles.slotCard} ${styles.slotCardAccent}`
          : state.flash > 0.2 || isHighlighted
            ? `${styles.slotCard} ${styles.slotCardFlash}`
            : styles.slotCard;
        const chipClass = slot.accent
          ? state.flash > 0.2
            ? `${styles.chip} ${styles.chipAccentActive}`
            : `${styles.chip} ${styles.chipAccent}`
          : state.flash > 0.2
            ? `${styles.chip} ${styles.chipActive}`
            : styles.chip;

        return (
          <g
            key={slot.tag}
            data-testid={`mass-slot-${slot.group}`}
            data-group={slot.group}
            data-highlighted={isHighlighted ? 'true' : 'false'}
            className={`${styles.interactiveGroup} ${isDim ? styles.isDimmed : styles.isHighlighted}`}
            onMouseEnter={() => onHoverGroup(slot.group)}
            onMouseLeave={() => onHoverGroup(null)}
            onClick={() => onToggleGroup(slot.group)}
          >
            {/* Full-row transparent hit target for desktop pointer-fine hover/click */}
            <rect x="248" y={slot.y} width="492" height="48" fill="transparent" />
            <rect x="248" y={slot.y} width="234" height="48" className={slotClass} />
            <text x="262" y={slot.y + 20} className="msvg-mono-strong">
              {slot.tag}
            </text>
            <text x="262" y={slot.y + 37} className="msvg-mono-muted">
              {slot.subtitle} · mass n = {state.n}
            </text>

            {/* Multiplicity counter chip */}
            <rect x="414" y={slot.y + 12} width="58" height="24" className={chipClass} />
            <text
              x="443"
              y={slot.y + 28}
              textAnchor="middle"
              className="msvg-mono-strong"
              data-testid={`mass-chip-${slot.group}`}
            >
              n={state.n}
            </text>

            {/* Connector arrow to softmax bias */}
            <line
              x1="482"
              y1={centerY}
              x2="530"
              y2={centerY}
              className={slot.accent ? styles.arrowLineAccent : styles.arrowLine}
            />
            <polygon
              points={`528,${centerY - 3.5} 535,${centerY} 528,${centerY + 3.5}`}
              className={slot.accent ? styles.arrowHeadAccent : styles.arrowHead}
            />
            {state.arrowPulse >= 0 && (
              <rect
                x={484 + state.arrowPulse * 44 - 2.5}
                y={centerY - 2.5}
                width="5"
                height="5"
                className={slot.accent ? styles.packetAccent : styles.packet}
              />
            )}

            {/* Softmax mass bias bar */}
            <rect x="538" y={slot.y + 10} width="202" height="28" className={styles.barTrack} />
            {state.barW > 0 && (
              <>
                <rect
                  x="538"
                  y={slot.y + 10}
                  width={state.barW}
                  height="28"
                  data-testid={`mass-bar-${slot.group}`}
                  className={slot.accent ? styles.barFillAccent : styles.barFill}
                />
                <rect
                  x={538 + state.barW - 2}
                  y={slot.y + 10}
                  width="2"
                  height="28"
                  className={slot.accent ? styles.barEdgeAccent : styles.barEdge}
                />
              </>
            )}
            <text x="548" y={slot.y + 28} className="msvg-mono-strong">
              bias {state.biasLabel}
            </text>
          </g>
        );
      })}

      {/* Interactive trace footer */}
      <text
        x="20"
        y="298"
        className={activeGroup !== null ? styles.footerStrong : styles.footerNote}
        data-testid="mass-trace-note"
      >
        {footerMessage}
      </text>
    </svg>
  );
}

const PHASE_BASE_ANGLES = [-140, -52, 34, 128] as const;
const PHASE_BANDS = [
  { name: 'Band 0 (Low freq)', cf2: 0.96, naive: 0.88 },
  { name: 'Band 1 (Mid-low)', cf2: 0.91, naive: 0.54 },
  { name: 'Band 2 (Mid-high)', cf2: 0.86, naive: 0.24 },
  { name: 'Band 3 (High freq)', cf2: 0.82, naive: 0.11 },
] as const;

type PhaseReadoutSvgProps = StageSvgProps & {
  mode: 'cf2' | 'naive';
};

function PhaseReadoutSvg({ mode, elapsedMs, settled, animState }: PhaseReadoutSvgProps) {
  const isCf2 = mode === 'cf2';
  const modeBlend = useSmoothScalar(isCf2 ? 1 : 0, 440, settled);

  const cx = 186;
  const cy = 152;
  const r = 80;

  const tSec = settled ? 0 : elapsedMs / 1000;
  const driftDeg = tSec * 20;

  // Live RoPE high-frequency phase vectors fanning across opposite quadrants
  const angles = PHASE_BASE_ANGLES.map(
    (base, idx) => base + driftDeg + Math.sin(tSec * 1.15 + idx * 1.55) * 14,
  );
  const points = angles.map((deg) => {
    const rad = (deg * Math.PI) / 180;
    return {
      deg,
      rad,
      cos: Math.cos(rad),
      sin: Math.sin(rad),
      x: cx + Math.cos(rad) * r,
      y: cy + Math.sin(rad) * r,
    };
  });

  // Exact vector mean (destructive cancellation in naive post-RoPE cosine averaging)
  const avgX = points.reduce((acc, p) => acc + p.cos, 0) / points.length;
  const avgY = points.reduce((acc, p) => acc + p.sin, 0) / points.length;
  const avgMag = Math.hypot(avgX, avgY);

  // Bessel-calibrated preserved resultant tracking coherent phase direction
  const cf2AngleRad = ((-31 + driftDeg) * Math.PI) / 180;
  const cf2Amp = 0.84;
  const cf2X = Math.cos(cf2AngleRad) * cf2Amp;
  const cf2Y = Math.sin(cf2AngleRad) * cf2Amp;

  // Smoothly interpolated active resultant vector
  const resX = avgX + (cf2X - avgX) * modeBlend;
  const resY = avgY + (cf2Y - avgY) * modeBlend;
  const resMag = Math.hypot(resX, resY);
  const resTipX = cx + resX * r;
  const resTipY = cy + resY * r;

  // Arrowhead triangle aligned along resultant direction
  const resAngle = Math.atan2(resY, resX);
  const headLen = resMag > 0.14 ? 8 : 5;
  const arrowP1 = `${resTipX},${resTipY}`;
  const arrowP2 = `${resTipX - headLen * Math.cos(resAngle - 0.42)},${resTipY - headLen * Math.sin(resAngle - 0.42)}`;
  const arrowP3 = `${resTipX - headLen * Math.cos(resAngle + 0.42)},${resTipY - headLen * Math.sin(resAngle + 0.42)}`;

  // Bessel envelope ring radius and rotating dash offset
  const envelopeR = r * (0.2 + 0.64 * modeBlend);
  const ringDashOffset = settled ? 0 : -(tSec * 14);

  return (
    <svg
      viewBox="0 0 760 316"
      className={`mechanism-svg ${styles.draftingSvg}`}
      role="img"
      data-testid="phase-readout-svg"
      data-anim-state={animState}
      data-phase-mode={mode}
      data-mode-blend={modeBlend.toFixed(2)}
      aria-label={
        isCf2
          ? 'Animated diagram of Context Folding quenched Fenton-Wilkinson and 4-band Bessel readout preserving high-frequency RoPE attention amplitude'
          : 'Animated diagram of naive post-RoPE cosine merging cancelling high-frequency phase vectors toward zero'
      }
    >
      <DraftingGrid />

      <text x="24" y="20" className="msvg-kicker">
        ILLUSTRATIVE ROPE PHASE CIRCLE (CLUSTER TOKENS)
      </text>
      <text x="392" y="20" className="msvg-kicker">
        ILLUSTRATIVE BAND RETENTION ({isCf2 ? 'CF-PHASE ROPE' : 'NAIVE COSINE'})
      </text>

      {/* Unit circle, half-radius reference, and drafting axes */}
      <circle cx={cx} cy={cy} r={r} className={styles.unitCircle} />
      <circle cx={cx} cy={cy} r={r * 0.5} className={styles.innerCircle} />
      <line x1={cx - r - 12} y1={cy} x2={cx + r + 12} y2={cy} className={styles.phaseAxis} />
      <line x1={cx} y1={cy - r - 12} x2={cx} y2={cy + r + 12} className={styles.phaseAxis} />

      {/* Cardinal perimeter ticks */}
      {[0, 90, 180, 270].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        return (
          <line
            key={`tick-${deg}`}
            x1={cx + Math.cos(rad) * (r - 3)}
            y1={cy + Math.sin(rad) * (r - 3)}
            x2={cx + Math.cos(rad) * (r + 3)}
            y2={cy + Math.sin(rad) * (r + 3)}
            className={styles.regMark}
          />
        );
      })}

      {/* Opposing-phase cancellation chords (visible in KVMerger Cosine mode) */}
      {modeBlend < 0.96 && (
        <g opacity={1 - modeBlend}>
          <line
            x1={points[0].x}
            y1={points[0].y}
            x2={points[2].x}
            y2={points[2].y}
            className={styles.cancelPair}
          />
          <line
            x1={points[1].x}
            y1={points[1].y}
            x2={points[3].x}
            y2={points[3].y}
            className={styles.cancelPair}
          />
          <circle cx={cx} cy={cy} r={Math.max(10, avgMag * r + 7)} className={styles.collapseRing} />
        </g>
      )}

      {/* Quenched Fenton-Wilkinson + Bessel calibration envelope ring */}
      {modeBlend > 0.04 && (
        <g opacity={modeBlend}>
          <circle
            cx={cx}
            cy={cy}
            r={envelopeR}
            strokeDashoffset={ringDashOffset}
            className={styles.besselRing}
            data-testid="bessel-envelope-ring"
          />
          {/* Faint recovery bridge from collapsed naive centroid out to preserved Bessel amplitude */}
          <line
            x1={cx + avgX * r}
            y1={cy + avgY * r}
            x2={resTipX}
            y2={resTipY}
            className={styles.ghostBridge}
          />
          <circle cx={cx + avgX * r} cy={cy + avgY * r} r="3" className={styles.resultDotMuted} />
        </g>
      )}

      {/* Individual RoPE phase token vectors k1..k4 */}
      {points.map((pt, idx) => (
        <g key={`k-${idx}`} data-testid={`rope-vector-${idx + 1}`}>
          <line x1={cx} y1={cy} x2={pt.x} y2={pt.y} className={styles.phaseRay} />
          <rect x={pt.x - 3} y={pt.y - 3} width="6" height="6" className={styles.phaseDot} />
          <text
            x={cx + pt.cos * (r + 16)}
            y={cy + pt.sin * (r + 16) + 3.5}
            textAnchor="middle"
            className="msvg-mono-muted"
          >
            k{idx + 1}
          </text>
        </g>
      ))}

      {/* Active resultant amplitude vector */}
      <g data-testid="phase-resultant-vector">
        <line
          x1={cx}
          y1={cy}
          x2={resTipX}
          y2={resTipY}
          className={modeBlend >= 0.5 ? styles.resultVecAccent : styles.resultVecMuted}
        />
        {resMag > 0.12 ? (
          <polygon
            points={`${arrowP1} ${arrowP2} ${arrowP3}`}
            className={modeBlend >= 0.5 ? styles.resultDotAccent : styles.resultDotMuted}
          />
        ) : (
          <circle
            cx={resTipX}
            cy={resTipY}
            r="4.5"
            className={modeBlend >= 0.5 ? styles.resultDotAccent : styles.resultDotMuted}
          />
        )}
        <circle cx={cx} cy={cy} r="2.5" className={styles.phaseDot} />
      </g>

      {/* Compact live amplitude pill below unit circle */}
      <rect
        x="76"
        y="254"
        width="220"
        height="22"
        className={isCf2 ? styles.readoutPillAccent : styles.readoutPill}
      />
      <text
        x="186"
        y="269"
        textAnchor="middle"
        className="msvg-mono-strong"
        data-testid="phase-amplitude-readout"
      >
        {isCf2
          ? `Illustrative |R| = ${resMag.toFixed(2)} (naive ${avgMag.toFixed(2)})`
          : `Cosine |k_bar| = ${resMag.toFixed(2)} (cancelled)`}
      </text>

      {/* Left footer */}
      <text
        x={cx}
        y="296"
        textAnchor="middle"
        className={isCf2 ? 'msvg-mono-strong' : 'msvg-mono-muted'}
      >
        {isCf2
          ? 'Illustrative 0.84 resultant · Bessel + FW dispersion'
          : 'Naive average cancels opposite phases (|k_bar| collapses)'}
      </text>

      {/* Right column: 4-band schematic retention bars */}
      {PHASE_BANDS.map((b, i) => {
        const y = 60 + i * 50;
        const val = b.naive + (b.cf2 - b.naive) * modeBlend;
        const refVal = isCf2 ? b.naive : b.cf2;
        const barW = Math.round(val * 344);
        const refX = 392 + Math.round(refVal * 344);
        return (
          <g key={b.name} data-testid={`phase-band-${i}`}>
            <text x="392" y={y} className="msvg-mono">
              {b.name}
            </text>
            <text x="736" y={y} textAnchor="end" className="msvg-mono-strong">
              {Math.round(val * 100)}%
            </text>
            <rect x="392" y={y + 8} width="344" height="20" className={styles.barTrack} />
            <rect
              x="392"
              y={y + 8}
              width={barW}
              height="20"
              data-testid={`phase-band-bar-${i}`}
              className={modeBlend >= 0.5 ? styles.barFillAccent : styles.barFillCollapsed}
            />
            {barW > 2 && (
              <rect
                x={392 + barW - 2}
                y={y + 8}
                width="2"
                height="20"
                className={modeBlend >= 0.5 ? styles.barEdgeAccent : styles.barEdge}
              />
            )}
            {/* Comparison reference tick showing the opposite mode's retention */}
            <line x1={refX} y1={y + 6} x2={refX} y2={y + 30} className={styles.barRefTick} />
          </g>
        );
      })}

      {/* Right column explanatory subtitle and footer */}
      <text x="392" y="269" className={styles.footerStrong}>
        {isCf2
          ? 'Illustrative 4-band profiles (quenched FW + Bessel)'
          : 'Post-RoPE cosine averaging collapses high-frequency bands'}
      </text>
      <text x="392" y="296" className="msvg-mono-muted">
        {isCf2
          ? 'CF-Phase fits 2 doc-only params frozen before questions'
          : 'Count-only drops 44 B/slot metadata for ~7% more slots'}
      </text>
    </svg>
  );
}

const TAPE_TOKENS = [
  { x: 36, w: 78, txt: '... doc', hit: false },
  { x: 126, w: 78, txt: 'batch', hit: false },
  { x: 214, w: 94, txt: 'KEY-492', hit: true },
  { x: 318, w: 94, txt: '= 8814', hit: true },
  { x: 422, w: 80, txt: 'stored', hit: false },
  { x: 514, w: 80, txt: 'across', hit: false },
  { x: 606, w: 116, txt: 'region ...', hit: false },
] as const;

const ARC_A = {
  p0: { x: 261, y: 76 },
  p1: { x: 261, y: 114 },
  p2: { x: 458, y: 108 },
  p3: { x: 458, y: 144 },
};

const ARC_B = {
  p0: { x: 365, y: 76 },
  p1: { x: 365, y: 114 },
  p2: { x: 650, y: 108 },
  p3: { x: 650, y: 144 },
};

const REPLAY_CYCLE_MS = 5400;

type AtomsReplaySvgProps = StageSvgProps & {
  replayActive: boolean;
};

function AtomsReplaySvg({
  replayActive,
  elapsedMs,
  settled,
  animState,
}: AtomsReplaySvgProps) {
  const replayBlend = useSmoothScalar(replayActive ? 1 : 0, 380, settled);
  const lastActiveExactRef = useRef(1.0);

  const cycle = settled ? 0.82 : (elapsedMs % REPLAY_CYCLE_MS) / REPLAY_CYCLE_MS;
  const resetDecay = !settled && cycle > 0.94 ? 1 - easeInOutCubic((cycle - 0.94) / 0.06) : 1;

  // Compute live extraction milestones when replayActive is enabled
  const scanProgress = replayActive
    ? settled
      ? 1
      : clamp01(cycle / 0.22)
    : 0;
  const locked = replayActive && (settled || (cycle >= 0.22 && cycle <= 0.94));
  const arcAU = replayActive
    ? settled
      ? 1
      : clamp01((cycle - 0.34) / 0.16)
    : 0;
  const arcBU = replayActive
    ? settled
      ? 1
      : clamp01((cycle - 0.48) / 0.16)
    : 0;

  const slotAActive = replayActive && (settled || (arcAU >= 0.98 && resetDecay > 0.25));
  const slotBActive = replayActive && (settled || (arcBU >= 0.98 && resetDecay > 0.25));

  const pinnedCount = (slotAActive ? 1 : 0) + (slotBActive ? 1 : 0);
  const clusterN = replayActive ? 7 - pinnedCount : 7;
  const clusterBias = formatLogBias(clusterN);

  // Replay slots filled readout bar (0/2 -> 1/2 -> 2/2, strictly non-accuracy slot-fill indicator)
  const snapA = clamp01((arcAU - 0.72) / 0.28);
  const snapB = clamp01((arcBU - 0.72) / 0.28);
  const cycleSlotFill = settled
    ? 1.0
    : (0.5 * easeOutCubic(snapA) + 0.5 * easeOutCubic(snapB)) * resetDecay;
  if (replayActive) {
    lastActiveExactRef.current = cycleSlotFill;
  }
  const slotFillFrac = replayActive
    ? cycleSlotFill
    : lastActiveExactRef.current * replayBlend;
  const exactBarW = Math.round(slotFillFrac * 376);
  const replaySlotsReadout = `Replay slots filled ${pinnedCount}/2`;

  const slotAOpacity = slotAActive ? 1 : 0.48 + (!replayActive ? 0.52 * replayBlend : 0);
  const slotBOpacity = slotBActive ? 1 : 0.48 + (!replayActive ? 0.52 * replayBlend : 0);

  // Scanner X coordinate sweeps from x=36 across the tape and locks onto KEY-492 / = 8814
  const scanX = 36 + easeInOutCubic(scanProgress) * 178;
  const showScanHead = replayActive && !settled && cycle < 0.24;

  // Brief deduction flash badges (-1) on parent cluster when each atom lands
  const deductFlashA = replayActive && !settled && cycle >= 0.48 && cycle < 0.58;
  const deductFlashB = replayActive && !settled && cycle >= 0.62 && cycle < 0.72;
  const deductFlash = deductFlashA || deductFlashB;

  const statusTag = !replayActive
    ? 'PRE-QUERY FOLDED STATE'
    : locked && pinnedCount === 2
      ? 'VICTIMS FOLDED -> RE-ENCODED (2/2)'
      : locked
        ? 'SPAN LOCKED -> RE-ENCODING (K=2)'
        : 'QUERY CUE -> SCANNING LOG';

  const footerText = !replayActive
    ? 'Counts balance (7 = 7). Toggle Query Replay On to fold victims first and debit eligible donors.'
    : pinnedCount === 2
      ? 'Counts balance exactly (5 + 1 + 1 = 7); donor ancestry and attention mass are approximate.'
      : pinnedCount === 1
        ? 'Counts balance exactly (6 + 1 = 7); donor ancestry and attention mass are approximate.'
        : 'Fold victims first; re-encoded singletons debit eligible donors (exact counts, approx mass).';

  // Traveling packet coordinates along Bezier arcs
  const pktA =
    replayActive && !settled && arcAU > 0 && arcAU < 1
      ? evalCubicBezier(ARC_A.p0, ARC_A.p1, ARC_A.p2, ARC_A.p3, easeInOutCubic(arcAU))
      : null;
  const pktB =
    replayActive && !settled && arcBU > 0 && arcBU < 1
      ? evalCubicBezier(ARC_B.p0, ARC_B.p1, ARC_B.p2, ARC_B.p3, easeInOutCubic(arcBU))
      : null;

  return (
    <svg
      viewBox="0 0 760 316"
      className={`mechanism-svg ${styles.draftingSvg}`}
      role="img"
      data-testid="atoms-replay-svg"
      data-anim-state={animState}
      data-replay-active={replayActive ? 'true' : 'false'}
      data-cluster-mass={String(clusterN)}
      aria-label="Animated diagram showing bounded token-ID tape scanning and replaying rare query-triggered spans into pinned n=1 slots while conserving total mass"
    >
      <DraftingGrid />

      <text x="24" y="20" className="msvg-kicker">
        1. REPLAY LOG (3L+16 B, O(L); FIXED RING CAPS COVERAGE)
      </text>
      <text x="736" y="20" textAnchor="end" className={replayActive ? styles.statusTextAccent : 'msvg-kicker'}>
        {statusTag}
      </text>

      {/* Token-ID Tape strip */}
      <rect x="24" y="34" width="712" height="50" className={styles.slotCard} />

      {/* Moving query cue scanner beam */}
      {showScanHead && (
        <g data-testid="replay-scan-head">
          <rect x={scanX - 10} y="35" width="20" height="48" className={styles.scanBeam} />
          <line x1={scanX} y1="32" x2={scanX} y2="86" className={styles.scanHead} />
        </g>
      )}

      {TAPE_TOKENS.map((t) => {
        const isHitActive = t.hit && locked;
        const underScan = showScanHead && scanX >= t.x && scanX <= t.x + t.w;
        return (
          <g key={t.txt}>
            <rect
              x={t.x}
              y="43"
              width={t.w}
              height="32"
              className={
                isHitActive
                  ? `${styles.chip} ${styles.chipAccentActive}`
                  : underScan
                    ? `${styles.tokenBox} ${styles.tokenBoxPulse}`
                    : styles.tokenBox
              }
            />
            <text
              x={t.x + t.w / 2}
              y="63"
              textAnchor="middle"
              className={isHitActive ? 'msvg-mono-strong' : 'msvg-mono'}
            >
              {t.txt}
            </text>
          </g>
        );
      })}

      {/* Crisp accent lock brackets framing the verbatim needle span */}
      {locked && (
        <g data-testid="replay-lock-brackets">
          <path d="M 210 47 V 39 H 222" className={styles.lockBracket} />
          <path d="M 404 39 H 416 V 47" className={styles.lockBracket} />
          <path d="M 210 71 V 79 H 222" className={styles.lockBracket} />
          <path d="M 404 79 H 416 V 71" className={styles.lockBracket} />
        </g>
      )}

      {/* Lower section kicker (kept clear of extraction arcs to the right) */}
      <text x="24" y="128" className="msvg-kicker">
        2. LIVE KV MASS STORE
      </text>

      {/* Extraction Bezier arcs */}
      {replayBlend > 0.04 && (
        <g opacity={replayBlend}>
          <path
            d={cubicPath(ARC_A.p0, ARC_A.p1, ARC_A.p2, ARC_A.p3)}
            className={arcAU > 0 ? styles.extractArcActive : styles.extractArc}
          />
          <path
            d={cubicPath(ARC_B.p0, ARC_B.p1, ARC_B.p2, ARC_B.p3)}
            className={arcBU > 0 ? styles.extractArcActive : styles.extractArc}
          />
          {/* Target arrowheads at slot entrances */}
          <polygon points="454,138 458,145 462,138" className={styles.arrowHeadAccent} />
          <polygon points="646,138 650,145 654,138" className={styles.arrowHeadAccent} />
        </g>
      )}

      {/* Animated extracted verbatim packets riding the Bezier arcs */}
      {pktA && (
        <rect
          data-testid="replay-packet-a"
          x={pktA.x - 4.5}
          y={pktA.y - 4.5}
          width="9"
          height="9"
          className={styles.packetAccent}
        />
      )}
      {pktB && (
        <rect
          data-testid="replay-packet-b"
          x={pktB.x - 4.5}
          y={pktB.y - 4.5}
          width="9"
          height="9"
          className={styles.packetAccent}
        />
      )}

      {/* Folded cluster slot showing exact real-time mass deduction */}
      <rect
        x="24"
        y="144"
        width="318"
        height="84"
        className={deductFlash ? `${styles.slotCard} ${styles.slotCardFlash}` : styles.slotCard}
      />
      <text x="40" y="170" className="msvg-mono-strong">
        Eligible Donor Cluster #14 (RHT-Q4)
      </text>
      <text x="40" y="191" className="msvg-mono-muted">
        {pinnedCount > 0
          ? `${pinnedCount} ${pinnedCount === 1 ? 'singleton' : 'singletons'} debited -> donor count n = ${clusterN}`
          : 'Fold victims first; eligible donor holds count n = 7'}
      </text>
      <rect
        x="40"
        y="201"
        width="116"
        height="20"
        className={deductFlash ? `${styles.chip} ${styles.chipActive}` : styles.chip}
      />
      <text
        x="98"
        y="215"
        textAnchor="middle"
        className="msvg-mono-strong"
        data-testid="replay-cluster-chip"
      >
        n = {clusterN} ({clusterBias})
      </text>
      {pinnedCount > 0 && (
        <g>
          <rect x="166" y="201" width="112" height="20" className={styles.deductBadge} />
          <text x="222" y="215" textAnchor="middle" className="msvg-mono-strong">
            count -{pinnedCount} exact
          </text>
        </g>
      )}

      {/* Pinned Slot A */}
      <g
        data-testid="replay-slot-a"
        data-pinned={slotAActive ? 'true' : 'false'}
      >
        <rect
          opacity={slotAOpacity}
          x="372"
          y="144"
          width="172"
          height="84"
          className={
            slotAActive
              ? `${styles.slotCard} ${styles.slotCardAccent}`
              : `${styles.slotCard} ${styles.slotCardDim}`
          }
        />
        <text x="388" y="170" className="msvg-mono-strong">
          Pinned Slot A
        </text>
        <text x="388" y="191" className="msvg-mono-muted">
          {slotAActive ? 'KEY-492 · verbatim' : 'Idle until query match'}
        </text>
        <text x="388" y="214" className="msvg-mono-strong">
          {slotAActive ? 'n = 1 (exact KV)' : 'n = 0'}
        </text>
      </g>

      {/* Pinned Slot B */}
      <g
        data-testid="replay-slot-b"
        data-pinned={slotBActive ? 'true' : 'false'}
      >
        <rect
          opacity={slotBOpacity}
          x="564"
          y="144"
          width="172"
          height="84"
          className={
            slotBActive
              ? `${styles.slotCard} ${styles.slotCardAccent}`
              : `${styles.slotCard} ${styles.slotCardDim}`
          }
        />
        <text x="580" y="170" className="msvg-mono-strong">
          Pinned Slot B
        </text>
        <text x="580" y="191" className="msvg-mono-muted">
          {slotBActive ? '= 8814 · verbatim' : 'Idle until query match'}
        </text>
        <text x="580" y="214" className="msvg-mono-strong">
          {slotBActive ? 'n = 1 (exact KV)' : 'n = 0'}
        </text>
      </g>

      {/* Replay slot-fill readout bar */}
      <text x="24" y="261" className="msvg-kicker">
        REPLAY SLOT OCCUPANCY
      </text>
      <rect x="192" y="247" width="376" height="18" className={styles.barTrack} />
      <rect
        x="192"
        y="247"
        width={exactBarW}
        height="18"
        data-testid="replay-exact-bar"
        className={replayActive && pinnedCount > 0 ? styles.barFillAccent : styles.barFillCollapsed}
      />
      {exactBarW > 2 && (
        <rect
          x={192 + exactBarW - 2}
          y="247"
          width="2"
          height="18"
          className={replayActive && pinnedCount > 0 ? styles.barEdgeAccent : styles.barEdge}
        />
      )}
      <text
        x="736"
        y="260"
        textAnchor="end"
        className="msvg-mono-strong"
        data-testid="replay-exact-value"
      >
        {replaySlotsReadout}
      </text>

      {/* Conservation ledger footer */}
      <text x="24" y="296" className="msvg-mono-strong">
        {footerText}
      </text>
    </svg>
  );
}
