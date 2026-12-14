'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  getMethodGuide,
  groupLabel,
  percentOfFullKv,
  shortPointName,
  type ParetoData,
  type ParetoPoint,
} from '@/lib/papers/context-folding-data';
import { homepagePalettes } from '@/lib/homepage-design/choices';
import DecodeText from './DecodeText';
import {
  mountPareto3DEngine,
  type CameraPreset,
  type LabelMode,
  type Pareto3DEngineHandle,
  type WalkthroughLifecycleState,
  type WalkthroughStepIndex,
} from './pareto3d-engine';
import {
  formatMib,
  getWalkthroughSteps,
} from './pareto3d-walkthrough';
import type { Pareto3DClientProps } from './Pareto3DClient';
import styles from './Pareto3DWalkthrough.module.css';

const PRESETS: readonly { id: CameraPreset; label: string; short: string }[] = [
  { id: 'hero', label: 'Hero 3D', short: 'Hero 3D' },
  { id: 'top', label: 'Top-Down', short: 'Top-Down' },
  { id: 'side', label: 'Side', short: 'Side' },
  { id: 'front', label: 'Front', short: 'Front' },
];

// Curated subset of the site's palettes for inspecting the drafting plate on light and dark papers.
const PAPER_PREVIEWS = [
  { index: 0, name: homepagePalettes[0].name }, // Ivory
  { index: 1, name: homepagePalettes[1].name }, // Blueprint
  { index: 4, name: homepagePalettes[4].name }, // Carbon
  { index: 3, name: homepagePalettes[3].name }, // Moss
] as const;

const OPTIONAL_CF_VARIANT_IDS: readonly string[] = [
  'cf_phase',
  'cf_witness',
  'cf_witness_val',
  'cf_count_fixed',
];

const SHORT_DATASET_LABELS: Record<string, string> = {
  qwen2_5_3b_16k_confirm: 'Qwen2.5-3B · 16K',
  qwen2_5_3b_4k_confirm: 'Qwen2.5-3B · 4K',
  smollm2_1_7b_4k_confirm: 'SmolLM2-1.7B · 4K',
  qwen2_5_3b: 'Qwen2.5-3B · 4K · All baselines',
  qwen2_5_3b_16k: 'Qwen2.5-3B · 16K · All baselines',
  qwen2_5_7b: 'Qwen2.5-7B · 4K',
  qwen2_5_7b_8k: 'Qwen2.5-7B · 8K',
  qwen2_5_7b_16k: 'Qwen2.5-7B · 16K',
  smollm2_1_7b: 'SmolLM2-1.7B · 4K · Archive',
  smollm2_1_7b_8k: 'SmolLM2-1.7B · 8K',
};

const LABEL_MODE_CYCLE: Record<LabelMode, LabelMode> = {
  hover: 'all',
  all: 'off',
  off: 'hover',
};

const LABEL_MODE_TEXT: Record<LabelMode, string> = {
  hover: 'Labels: Hover',
  all: 'Labels: All',
  off: 'Labels: Off',
};

const LABEL_MODE_NAME: Record<LabelMode, string> = {
  hover: 'Hover',
  all: 'All',
  off: 'Off',
};

function shortDatasetLabel(key: string, fullLabel: string): string {
  return SHORT_DATASET_LABELS[key] ?? fullLabel.split('(')[0].trim();
}

type Pareto3DFigureProps = Pareto3DClientProps;

function WalkthroughActionIcon({ action }: { action: 'pause' | 'play' | 'replay' }) {
  if (action === 'pause') {
    return (
      <svg
        className={styles.walkthroughPlayIcon}
        viewBox="0 0 12 12"
        fill="currentColor"
        aria-hidden="true"
      >
        <rect x="2" y="1.5" width="3" height="9" />
        <rect x="7" y="1.5" width="3" height="9" />
      </svg>
    );
  }
  if (action === 'play') {
    return (
      <svg
        className={styles.walkthroughPlayIcon}
        viewBox="0 0 12 12"
        fill="currentColor"
        aria-hidden="true"
      >
        <polygon points="2.5,1.5 10.5,6 2.5,10.5" />
      </svg>
    );
  }
  return (
    <svg
      className={styles.walkthroughPlayIcon}
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
      aria-hidden="true"
    >
      <path d="M9.5 6A3.5 3.5 0 1 1 6 2.5h2.2" />
      <polyline points="6.6,0.9 8.6,2.5 6.6,4.1" />
    </svg>
  );
}

export default function Pareto3DFigure({
  data,
  initialDatasetKey,
  figureLabel = 'Figure 4',
  autoWalkthrough = true,
}: Pareto3DFigureProps) {
  const datasetKeys = useMemo(() => Object.keys(data.datasets), [data.datasets]);
  const resolvedInitialDataset =
    initialDatasetKey && data.datasets[initialDatasetKey] ? initialDatasetKey : datasetKeys[0];
  const [datasetKey, setDatasetKey] = useState(resolvedInitialDataset);
  const activeDataset = data.datasets[datasetKey] ?? data.datasets[datasetKeys[0]];
  const defaultPoint = useMemo(
    () => activeDataset.points.find((p) => p.hero) ?? activeDataset.points[0] ?? null,
    [activeDataset],
  );

  const [preset, setPreset] = useState<CameraPreset>('hero');
  const [labelMode, setLabelMode] = useState<LabelMode>('hover');
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [enabledVariants, setEnabledVariants] = useState<string[]>([]);
  const [variantsMenuOpen, setVariantsMenuOpen] = useState(false);
  const [selectedPoint, setSelectedPoint] = useState<ParetoPoint | null>(null);
  const [hoveredPoint, setHoveredPoint] = useState<ParetoPoint | null>(null);
  const [popoverPoint, setPopoverPoint] = useState<ParetoPoint | null>(null);
  const [walkthroughStep, setWalkthroughStep] = useState<WalkthroughStepIndex>(
    autoWalkthrough ? 0 : 3,
  );
  const [walkthroughState, setWalkthroughState] = useState<WalkthroughLifecycleState>(
    autoWalkthrough ? 'idle' : 'settled',
  );
  const [walkthroughFocusPoint, setWalkthroughFocusPoint] = useState<ParetoPoint | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [activePalette, setActivePalette] = useState<number>(0);
  const [exploreOpen, setExploreOpen] = useState<boolean>(!autoWalkthrough);

  const confirmatoryDatasetKeys = useMemo(
    () => datasetKeys.filter((k) => data.datasets[k]?.status === 'confirmatory_locked'),
    [datasetKeys, data.datasets],
  );
  const archiveDatasetKeys = useMemo(
    () => datasetKeys.filter((k) => data.datasets[k]?.status !== 'confirmatory_locked'),
    [datasetKeys, data.datasets],
  );

  const optionalVariants = useMemo(
    () => activeDataset.points.filter((pt) => OPTIONAL_CF_VARIANT_IDS.includes(pt.id)),
    [activeDataset.points],
  );
  const hiddenPointIds = useMemo(
    () => OPTIONAL_CF_VARIANT_IDS.filter((id) => !enabledVariants.includes(id)),
    [enabledVariants],
  );
  const visiblePoints = useMemo(
    () => activeDataset.points.filter((pt) => !hiddenPointIds.includes(pt.id)),
    [activeDataset.points, hiddenPointIds],
  );
  const enabledVariantsInDatasetCount = useMemo(
    () => optionalVariants.filter((pt) => enabledVariants.includes(pt.id)).length,
    [optionalVariants, enabledVariants],
  );

  const walkthroughSteps = useMemo(
    () => getWalkthroughSteps(datasetKey, activeDataset, datasetKeys.length, visiblePoints),
    [datasetKey, activeDataset, datasetKeys.length, visiblePoints],
  );
  const activeWalkthroughStepCopy = walkthroughSteps[walkthroughStep] ?? walkthroughSteps[3];

  // Deterministic decode sweep counters per control / metric readout
  const [presetTick, setPresetTick] = useState(0);
  const [labelsTick, setLabelsTick] = useState(0);
  const [orbitTick, setOrbitTick] = useState(0);
  const [datasetTick, setDatasetTick] = useState(0);
  const [resetTick, setResetTick] = useState(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const variantsWrapRef = useRef<HTMLDivElement | null>(null);
  const variantsBtnRef = useRef<HTMLButtonElement | null>(null);
  const confirmTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const popoverCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const engineRef = useRef<Pareto3DEngineHandle | null>(null);
  const rowHighlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const highlightedRowRef = useRef<HTMLTableRowElement | null>(null);

  const displayedPoint = hoveredPoint ?? selectedPoint ?? walkthroughFocusPoint ?? defaultPoint;

  // Read any palette already active on <html> (for example, if navigated from /#147)
  useEffect(() => {
    const raw = document.documentElement.getAttribute('data-palette');
    const parsed = raw !== null ? Number(raw) : 0;
    if (Number.isInteger(parsed) && parsed >= 0) {
      setActivePalette(parsed);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (rowHighlightTimerRef.current !== null) {
        clearTimeout(rowHighlightTimerRef.current);
        rowHighlightTimerRef.current = null;
      }
      if (highlightedRowRef.current) {
        highlightedRowRef.current.classList.remove('is-row-highlighted');
        highlightedRowRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    const firstKey =
      initialDatasetKey && data.datasets[initialDatasetKey]
        ? initialDatasetKey
        : Object.keys(data.datasets)[0];

    try {
      const handle = mountPareto3DEngine(container, data, {
        dataset: firstKey,
        initialPreset: 'hero',
        labelMode: 'hover',
        autoOrbit: false,
        autoWalkthrough,
        initialSelectedId: null,
        initialHiddenPointIds: OPTIONAL_CF_VARIANT_IDS,
        onSelect: (pt) => {
          setSelectedPoint(pt);
        },
        onHover: (pt) => {
          setHoveredPoint(pt);
        },
        onPopoverChange: (pt) => {
          setPopoverPoint(pt);
        },
        onWalkthroughChange: (step, lifecycle, focusPt) => {
          setWalkthroughStep(step);
          setWalkthroughState(lifecycle);
          setWalkthroughFocusPoint(focusPt);
          if (step === 3 && (lifecycle === 'settled' || lifecycle === 'reduced')) {
            setExploreOpen(true);
          }
        },
        onStateChange: (nextState) => {
          setPreset(nextState.preset);
          setAutoOrbit(nextState.autoOrbit);
        },
        onContextLost: () => setWebglError(true),
        onContextRestored: () => setWebglError(false),
      });
      engineRef.current = handle;
      setWebglError(false);

      return () => {
        handle.dispose();
        engineRef.current = null;
      };
    } catch {
      setWebglError(true);
      return undefined;
    }
  }, [data, initialDatasetKey, autoWalkthrough]);

  useLayoutEffect(() => {
    engineRef.current?.syncPopoverElement(popoverRef.current, popoverPoint?.id ?? null);
  }, [popoverPoint, datasetKey, activePalette]);

  // Move keyboard focus into the detail popover when it opens (without scrolling the page).
  useEffect(() => {
    if (!popoverPoint) return;
    popoverCloseBtnRef.current?.focus({ preventScroll: true });
  }, [popoverPoint]);

  const handlePreset = useCallback((next: CameraPreset) => {
    setPreset(next);
    setPresetTick((t) => t + 1);
    engineRef.current?.setCameraPreset(next, true);
  }, []);

  const handleWalkthroughStep = useCallback((step: WalkthroughStepIndex) => {
    setVariantsMenuOpen(false);
    setHoveredPoint(null);
    setSelectedPoint(null);
    setPopoverPoint(null);
    setPreset('hero');
    setAutoOrbit(false);
    engineRef.current?.setWalkthroughStep(step, true);
  }, []);

  const handleWalkthroughPlayToggle = useCallback(() => {
    setVariantsMenuOpen(false);
    if (walkthroughState === 'playing') {
      engineRef.current?.pauseWalkthrough();
    } else {
      setHoveredPoint(null);
      setSelectedPoint(null);
      setPopoverPoint(null);
      setPreset('hero');
      setAutoOrbit(false);
      engineRef.current?.playWalkthrough();
    }
  }, [walkthroughState]);

  const handleToggleLabels = useCallback(() => {
    setLabelMode((prev) => {
      const next = LABEL_MODE_CYCLE[prev];
      engineRef.current?.setLabelMode(next);
      return next;
    });
    setLabelsTick((t) => t + 1);
  }, []);

  const handleToggleOrbit = useCallback(() => {
    setAutoOrbit((prev) => {
      const desired = !prev;
      const handle = engineRef.current;
      if (!handle) return false;
      handle.setAutoOrbit(desired);
      return handle.getState().autoOrbit;
    });
    setOrbitTick((t) => t + 1);
  }, []);

  // Close CF Variants menu on outside click or Escape.
  useEffect(() => {
    if (!variantsMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (variantsWrapRef.current && !variantsWrapRef.current.contains(e.target as Node)) {
        setVariantsMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setVariantsMenuOpen(false);
        variantsBtnRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [variantsMenuOpen]);

  const applyEnabledVariants = useCallback((nextEnabled: string[]) => {
    setEnabledVariants(nextEnabled);
    const nextHidden = OPTIONAL_CF_VARIANT_IDS.filter((id) => !nextEnabled.includes(id));
    engineRef.current?.setHiddenPointIds(nextHidden);
  }, []);

  const handleToggleVariant = useCallback(
    (pointId: string) => {
      const next = enabledVariants.includes(pointId)
        ? enabledVariants.filter((id) => id !== pointId)
        : [...enabledVariants, pointId];
      applyEnabledVariants(next);
    },
    [enabledVariants, applyEnabledVariants],
  );

  const handleToggleAllVariants = useCallback(() => {
    const idsInDataset = optionalVariants.map((pt) => pt.id);
    const allOn = idsInDataset.every((id) => enabledVariants.includes(id));
    if (allOn) {
      applyEnabledVariants(enabledVariants.filter((id) => !idsInDataset.includes(id)));
    } else {
      const merged = Array.from(new Set([...enabledVariants, ...idsInDataset]));
      applyEnabledVariants(merged);
    }
  }, [optionalVariants, enabledVariants, applyEnabledVariants]);

  const handleReset = useCallback(() => {
    setPreset('hero');
    setLabelMode('hover');
    setAutoOrbit(false);
    setHoveredPoint(null);
    setSelectedPoint(null);
    setPopoverPoint(null);
    setWalkthroughFocusPoint(null);
    setVariantsMenuOpen(false);
    setPresetTick((t) => t + 1);
    setLabelsTick((t) => t + 1);
    setResetTick((t) => t + 1);
    engineRef.current?.resetView();
  }, []);

  const handleDatasetSwitch = useCallback(
    (nextKey: string) => {
      if (nextKey === datasetKey || !data.datasets[nextKey]) return;
      setDatasetKey(nextKey);
      setDatasetTick((t) => t + 1);
      const nextDs = data.datasets[nextKey];
      const matching = selectedPoint
        ? nextDs.points.find((p) => p.id === selectedPoint.id) ?? null
        : null;
      setHoveredPoint(null);
      setPopoverPoint(null);
      setWalkthroughFocusPoint(null);
      setSelectedPoint(matching);
      engineRef.current?.setDataset(nextKey);
    },
    [data.datasets, datasetKey, selectedPoint],
  );

  const handleSelectMethod = useCallback(
    (pointId: string) => {
      const pt = activeDataset.points.find((p) => p.id === pointId) ?? null;
      setHoveredPoint(null);
      setSelectedPoint(pt);
      engineRef.current?.closePopover();
      engineRef.current?.selectPoint(pointId);
    },
    [activeDataset.points],
  );

  const handleClosePopover = useCallback(() => {
    const prevId = popoverPoint?.id ?? null;
    engineRef.current?.closePopover();
    setPopoverPoint(null);
    if (prevId) {
      engineRef.current?.focusPointLabel(prevId);
    }
  }, [popoverPoint]);

  const handleJumpToTable = useCallback(
    (pointId: string) => {
      const row = document.querySelector<HTMLTableRowElement>(
        `.paper-table[data-dataset="${datasetKey}"] tr[data-method-id="${pointId}"]`,
      );
      if (!row) return;

      const disclosure = row.closest('details');
      if (disclosure) disclosure.open = true;

      // A confirmatory row may also be in an inactive ledger tab.
      const panel = row.closest<HTMLElement>('[role="tabpanel"]');
      const tabId = panel?.getAttribute('aria-labelledby');
      if (panel?.hidden && tabId) document.getElementById(tabId)?.click();

      highlightedRowRef.current?.classList.remove('is-row-highlighted');
      if (rowHighlightTimerRef.current !== null) clearTimeout(rowHighlightTimerRef.current);
      highlightedRowRef.current = row;

      // Wait for the tab selection to render before measuring or focusing the row.
      requestAnimationFrame(() => {
        if (highlightedRowRef.current !== row) return;
        row.classList.add('is-row-highlighted');
        row.tabIndex = -1;
        row.focus({ preventScroll: true });
        row.scrollIntoView({
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
          block: 'center',
          inline: 'start',
        });
        rowHighlightTimerRef.current = setTimeout(() => {
          row.classList.remove('is-row-highlighted');
          highlightedRowRef.current = null;
          rowHighlightTimerRef.current = null;
        }, 2200);
      });
    },
    [datasetKey],
  );

  const handlePaperSwitch = useCallback((paletteIndex: number) => {
    setActivePalette(paletteIndex);
    document.documentElement.setAttribute('data-palette', String(paletteIndex));
    engineRef.current?.syncTheme();
  }, []);

  const pctFull =
    displayedPoint && activeDataset.fullKvMib
      ? percentOfFullKv(displayedPoint.memMib, activeDataset.fullKvMib)
      : '';
  const activeGuide = displayedPoint
    ? getMethodGuide(displayedPoint.id, datasetKey)
    : null;

  const popoverGuide = popoverPoint
    ? getMethodGuide(popoverPoint.id, datasetKey)
    : null;
  const popoverPctFull =
    popoverPoint && activeDataset.fullKvMib
      ? percentOfFullKv(popoverPoint.memMib, activeDataset.fullKvMib)
      : '';
  const popoverColor = popoverPoint
    ? engineRef.current?.getPointColor(popoverPoint.id) ?? popoverPoint.color
    : undefined;

  const playButtonAction: 'pause' | 'play' | 'replay' =
    walkthroughState === 'playing'
      ? 'pause'
      : walkthroughState === 'paused' || walkthroughState === 'idle'
        ? 'play'
        : 'replay';
  const playButtonLabel =
    playButtonAction === 'pause'
      ? 'Pause'
      : playButtonAction === 'play'
        ? 'Play'
        : 'Replay';
  const playButtonAriaLabel =
    playButtonAction === 'pause'
      ? 'Pause 3D frontier walkthrough'
      : playButtonAction === 'play'
        ? 'Play 3D frontier walkthrough'
        : 'Replay 3D frontier walkthrough';

  return (
    <section className="specimen-figure" aria-label="Interactive 3D Pareto Frontier">
      {/* Figure 4 Title & Caption Above Controls */}
      <div className={styles.figureHeader}>
        <p className={styles.figureTitle}>
          <strong>{figureLabel}.</strong> Interactive 3D memory-quality Pareto grid comparing KV
          compression (x), exact retrieval (y), and distributed aggregation (z). Drag to orbit,
          scroll or pinch to zoom, or click any pillar or the frontier ridge to inspect tradeoffs.
        </p>
      </div>

      {/* Compact Top Bar: 3 Confirmatory Underline Tabs + Development/Archive Select (<= ~54px desktop) */}
      <div className={styles.compactTopBar}>
        <div
          className={styles.confirmTabs}
          role="tablist"
          aria-label="Confirmatory N=64 benchmark datasets"
        >
          {confirmatoryDatasetKeys.map((key, idx) => {
            const ds = data.datasets[key];
            const isActive = key === datasetKey;
            return (
              <button
                key={key}
                ref={(el) => {
                  confirmTabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                data-dataset={key}
                data-series="confirm"
                aria-selected={isActive}
                tabIndex={isActive || (!confirmatoryDatasetKeys.includes(datasetKey) && idx === 0) ? 0 : -1}
                title={ds.label}
                className={
                  isActive ? `${styles.confirmTab} ${styles.confirmTabActive}` : styles.confirmTab
                }
                onClick={() => handleDatasetSwitch(key)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                    e.preventDefault();
                    const dir = e.key === 'ArrowRight' ? 1 : -1;
                    const nextIdx =
                      (idx + dir + confirmatoryDatasetKeys.length) % confirmatoryDatasetKeys.length;
                    const nextKey = confirmatoryDatasetKeys[nextIdx];
                    handleDatasetSwitch(nextKey);
                    confirmTabRefs.current[nextIdx]?.focus();
                  }
                }}
              >
                <DecodeText
                  text={shortDatasetLabel(key, ds.label)}
                  mode="control"
                  trigger={isActive ? datasetTick : 0}
                />
              </button>
            );
          })}
        </div>

        {archiveDatasetKeys.length > 0 && (
          <label className={styles.moreBenchmarksWrap}>
            <span className={styles.moreBenchmarksLabel}>More benchmarks</span>
            <select
              aria-label="Development sweeps and scaling archive datasets"
              data-testid="more-benchmarks-select"
              className={styles.moreBenchmarksSelect}
              value={archiveDatasetKeys.includes(datasetKey) ? datasetKey : ''}
              onChange={(e) => {
                if (e.target.value) handleDatasetSwitch(e.target.value);
              }}
            >
              <option value="">Development sweeps &amp; archive ({archiveDatasetKeys.length})</option>
              {archiveDatasetKeys.map((key) => {
                const ds = data.datasets[key];
                return (
                  <option key={key} value={key}>
                    {shortDatasetLabel(key, ds.label)}
                  </option>
                );
              })}
            </select>
          </label>
        )}
      </div>

      {/* 3D Drafting Viewport */}
      <div className="p3d-frame" data-testid="pareto3d-frame">
        <div ref={stageRef} className="p3d-stage-host" hidden={webglError} />
        <div
          ref={popoverRef}
          className="p3d-method-popover"
          data-testid="method-detail-popover"
          data-open={popoverPoint ? 'true' : 'false'}
          data-point-id={popoverPoint?.id ?? ''}
          role="dialog"
          aria-modal="false"
          aria-label={popoverPoint ? `${popoverPoint.name} details` : 'Method details'}
          aria-hidden={!popoverPoint}
        >
          {popoverPoint && (
            <>
              <div className="p3d-mp-head">
                <div className="p3d-mp-identity">
                  <div className="p3d-mp-title-row">
                    <span
                      className="p3d-mp-swatch"
                      style={{ background: popoverColor }}
                      aria-hidden="true"
                    />
                    <span className="p3d-mp-name">{popoverPoint.name}</span>
                  </div>
                  <span className="p3d-mp-badge">{groupLabel(popoverPoint.group)}</span>
                </div>
                <button
                  ref={popoverCloseBtnRef}
                  type="button"
                  className="p3d-mp-close"
                  aria-label="Close method details"
                  onClick={handleClosePopover}
                >
                  ×
                </button>
              </div>

              <dl className="p3d-mp-metrics">
                <div className="p3d-mp-metric">
                  <dt>Compression</dt>
                  <dd>{popoverPoint.comp.toFixed(2)}x</dd>
                </div>
                <div className="p3d-mp-metric">
                  <dt>Exact Retrieval</dt>
                  <dd>{popoverPoint.retr.toFixed(1)}%</dd>
                </div>
                <div className="p3d-mp-metric">
                  <dt>Aggregation</dt>
                  <dd>{popoverPoint.agg.toFixed(1)}%</dd>
                </div>
                <div className="p3d-mp-metric">
                  <dt>Live KV RAM</dt>
                  <dd>
                    {formatMib(popoverPoint.memMib)} MiB
                    {popoverPctFull && (
                      <span className="p3d-mp-sub">{popoverPctFull} of Full KV</span>
                    )}
                  </dd>
                </div>
                <div className="p3d-mp-metric">
                  <dt>4-Task Macro</dt>
                  <dd>
                    {popoverPoint.macro != null ? `${popoverPoint.macro.toFixed(1)}%` : 'Pending'}
                  </dd>
                </div>
                <div className="p3d-mp-metric">
                  <dt>Long PPL</dt>
                  <dd>{popoverPoint.ppl.toFixed(2)}</dd>
                </div>
              </dl>

              <div className="p3d-mp-body">
                {popoverGuide?.explainer && (
                  <p className="p3d-mp-explainer">{popoverGuide.explainer}</p>
                )}
                {popoverPoint.note && <p className="p3d-mp-note">{popoverPoint.note}</p>}
              </div>

              <div className="p3d-mp-footer">
                <div className="p3d-mp-refs">
                  {popoverGuide && popoverGuide.references.length > 0 ? (
                    popoverGuide.references.map((ref) => (
                      <a
                        key={ref.href}
                        href={ref.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p3d-mp-link"
                      >
                        <span>{ref.label}</span>
                        <span className="voxel-arrow" aria-hidden="true">{'↗\uFE0E'}</span>
                      </a>
                    ))
                  ) : popoverGuide?.forthcomingNote ? (
                    <span className="p3d-mp-forthcoming">{popoverGuide.forthcomingNote}</span>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="p3d-mp-jump"
                  data-testid="method-popover-jump-table"
                  onClick={() => handleJumpToTable(popoverPoint.id)}
                >
                  View in table
                </button>
              </div>
            </>
          )}
        </div>
        {webglError && (
          <div className="p3d-fallback" role="status">
            <p>
              WebGL is unavailable in this browser context. All confirmatory and archive
              measurements are listed in the results tables below.
            </p>
          </div>
        )}
      </div>

      {/* 4-Beat Walkthrough Narrative Bar & Live Caption */}
      <div className={styles.walkthroughSection} data-testid="pareto-walkthrough-bar">
        <div className={styles.walkthroughBar}>
          <div
            className={styles.walkthroughSteps}
            role="group"
            aria-label="3D frontier walkthrough steps"
          >
            {walkthroughSteps.map((item) => {
              const isActive = walkthroughStep === item.step;
              return (
                <button
                  key={item.step}
                  type="button"
                  data-walkthrough-btn={item.step}
                  aria-pressed={isActive}
                  aria-label={`Step ${item.indexLabel}: ${item.buttonLabel}`}
                  className={
                    isActive
                      ? `${styles.walkthroughStepBtn} ${styles.walkthroughStepBtnActive}`
                      : styles.walkthroughStepBtn
                  }
                  onClick={() => {
                    handleWalkthroughStep(item.step);
                  }}
                >
                  <span className={styles.walkthroughStamp} aria-hidden="true">
                    {item.indexLabel}
                  </span>
                  <span className={styles.walkthroughStepLabel}>{item.buttonLabel}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="pareto-walkthrough-play"
            data-walkthrough-action={playButtonAction}
            aria-label={playButtonAriaLabel}
            className={
              walkthroughState === 'playing'
                ? `${styles.walkthroughPlayBtn} ${styles.walkthroughPlayBtnActive}`
                : styles.walkthroughPlayBtn
            }
            onClick={handleWalkthroughPlayToggle}
          >
            <WalkthroughActionIcon action={playButtonAction} />
            <span className={styles.walkthroughPlayText}>{playButtonLabel}</span>
          </button>
        </div>

        <p
          className={styles.walkthroughCaption}
          data-testid="pareto-walkthrough-caption"
          aria-live="polite"
        >
          <span className={styles.walkthroughCaptionLead}>
            {activeWalkthroughStepCopy.indexLabel}. {activeWalkthroughStepCopy.buttonLabel}:
          </span>{' '}
          {activeWalkthroughStepCopy.caption}
        </p>
      </div>

      {/* Collapsible Explore Controls (closed during Beats 1-3, auto-opens on Beat 4 Explore all) */}
      <details
        className={styles.exploreDetails}
        data-testid="pareto-explore-controls"
        open={exploreOpen}
        onToggle={(e) => {
          setExploreOpen((e.currentTarget as HTMLDetailsElement).open);
        }}
      >
        <summary className={styles.exploreSummary}>Explore controls (camera, variants &amp; paper)</summary>
        <div className={styles.exploreBody}>
          <div className="specimen-controls" role="toolbar" aria-label="3D figure controls">
            <div className="specimen-control-group" role="group" aria-label="Camera presets">
              {PRESETS.map((item) => {
                const isActive = preset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-preset={item.id}
                    aria-pressed={isActive}
                    className={isActive ? 'specimen-btn is-active' : 'specimen-btn'}
                    onClick={() => handlePreset(item.id)}
                  >
                    <DecodeText
                      text={item.label}
                      mode="control"
                      trigger={isActive ? presetTick : 0}
                    />
                  </button>
                );
              })}
            </div>

            <div className="specimen-control-group" role="group" aria-label="Figure options">
              {optionalVariants.length > 0 && (
                <div className="specimen-variants-wrap" ref={variantsWrapRef}>
                  <button
                    ref={variantsBtnRef}
                    type="button"
                    data-testid="toggle-cf-variants"
                    aria-haspopup="menu"
                    aria-expanded={variantsMenuOpen}
                    className={
                      enabledVariantsInDatasetCount > 0 || variantsMenuOpen
                        ? 'specimen-btn is-active'
                        : 'specimen-btn'
                    }
                    onClick={() => setVariantsMenuOpen((open) => !open)}
                  >
                    {enabledVariantsInDatasetCount === 0
                      ? 'CF Variants: Main'
                      : `CF Variants: +${enabledVariantsInDatasetCount}`}
                  </button>
                  {variantsMenuOpen && (
                    <div
                      className="specimen-variants-menu"
                      role="menu"
                      data-testid="cf-variants-menu"
                      aria-label="Toggle Context Folding variants"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        data-testid="cf-variants-toggle-all"
                        className="specimen-variants-master"
                        onClick={handleToggleAllVariants}
                      >
                        {enabledVariantsInDatasetCount === optionalVariants.length
                          ? 'Show main CF only'
                          : `Show all ${optionalVariants.length} CF variants`}
                      </button>
                      <div className="specimen-variants-list">
                        {optionalVariants.map((pt) => {
                          const checked = enabledVariants.includes(pt.id);
                          return (
                            <button
                              key={pt.id}
                              type="button"
                              role="menuitemcheckbox"
                              aria-checked={checked}
                              data-variant-id={pt.id}
                              className={
                                checked
                                  ? 'specimen-variant-item is-checked'
                                  : 'specimen-variant-item'
                              }
                              onClick={() => handleToggleVariant(pt.id)}
                            >
                              <span className="specimen-variant-check" aria-hidden="true">
                                {checked ? '✓' : ''}
                              </span>
                              <span className="specimen-variant-name">{shortPointName(pt)}</span>
                              <span className="specimen-variant-meta">
                                {pt.retr.toFixed(1)}% R · {pt.agg.toFixed(1)}% A
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                data-testid="toggle-labels"
                data-label-mode={labelMode}
                aria-pressed={labelMode !== 'off'}
                aria-label={`Method labels: ${LABEL_MODE_NAME[labelMode]}. Click to cycle.`}
                className={`${labelMode !== 'off' ? 'specimen-btn is-active' : 'specimen-btn'} ${styles.hoverOnlyControl}`}
                onClick={handleToggleLabels}
              >
                <DecodeText
                  text={LABEL_MODE_TEXT[labelMode]}
                  mode="control"
                  trigger={labelsTick}
                />
              </button>

              <button
                type="button"
                data-testid="toggle-auto-orbit"
                aria-pressed={autoOrbit}
                className={autoOrbit ? 'specimen-btn is-active' : 'specimen-btn'}
                onClick={handleToggleOrbit}
              >
                <DecodeText
                  text={autoOrbit ? 'Orbit: On' : 'Orbit: Off'}
                  mode="control"
                  trigger={orbitTick}
                />
              </button>

              <button
                type="button"
                data-testid="reset-view"
                className="specimen-btn"
                onClick={handleReset}
              >
                Reset
              </button>
            </div>
          </div>

          <div className={styles.explorePaperRow}>
            <span className="specimen-bar-label">Paper</span>
            <div className="specimen-papers" role="group" aria-label="Drafting paper palette">
              {PAPER_PREVIEWS.map((paper) => {
                const isActive = activePalette === paper.index;
                return (
                  <button
                    key={paper.index}
                    type="button"
                    className={isActive ? 'specimen-paper-btn is-active' : 'specimen-paper-btn'}
                    aria-pressed={isActive}
                    onClick={() => handlePaperSwitch(paper.index)}
                  >
                    {paper.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </details>

      {/* Pinned Metric Inspector Strip */}
      {displayedPoint && (
        <div
          className="specimen-inspector"
          data-testid="pareto3d-inspector"
          aria-live="polite"
        >
          <div className="specimen-inspector-head">
            <div className="specimen-inspector-identity">
              <span className="specimen-inspector-title">
                <span
                  className={displayedPoint.hero ? 'voxel-dot is-hero' : 'voxel-dot'}
                  aria-hidden="true"
                />
                <strong>{displayedPoint.name}</strong>
              </span>
              <span className="specimen-inspector-group">
                {groupLabel(displayedPoint.group)}
                {pctFull ? ` · ${pctFull} of Full KV RAM` : ''}
              </span>
            </div>

            <label className="specimen-method-picker">
              <span className="specimen-picker-label">Inspect method</span>
              <select
                aria-label="Inspect method"
                value={displayedPoint.id}
                onChange={(e) => handleSelectMethod(e.target.value)}
                className="specimen-select"
              >
                {visiblePoints.map((pt) => (
                  <option key={pt.id} value={pt.id}>
                    {shortPointName(pt)} ({pt.comp.toFixed(2)}x)
                  </option>
                ))}
              </select>
            </label>
          </div>

          <dl className="specimen-metrics">
            <div className="specimen-metric">
              <dt>Compression</dt>
              <dd data-testid="metric-comp">
                <DecodeText
                  text={`${displayedPoint.comp.toFixed(2)}x`}
                  mode="metric"
                  trigger={`${displayedPoint.comp.toFixed(2)}x-${resetTick}`}
                />
              </dd>
            </div>
            <div className="specimen-metric">
              <dt>Exact Retrieval</dt>
              <dd data-testid="metric-retr">
                <DecodeText
                  text={`${displayedPoint.retr.toFixed(1)}%`}
                  mode="metric"
                  trigger={`${displayedPoint.retr.toFixed(1)}%-${resetTick}`}
                />
              </dd>
            </div>
            <div className="specimen-metric">
              <dt>Aggregation</dt>
              <dd data-testid="metric-agg">
                <DecodeText
                  text={`${displayedPoint.agg.toFixed(1)}%`}
                  mode="metric"
                  trigger={`${displayedPoint.agg.toFixed(1)}%-${resetTick}`}
                />
              </dd>
            </div>
            <div className="specimen-metric">
              <dt>Live KV RAM</dt>
              <dd data-testid="metric-mem">
                <DecodeText
                  text={`${formatMib(displayedPoint.memMib)} MiB`}
                  mode="metric"
                  trigger={`${formatMib(displayedPoint.memMib)} MiB-${resetTick}`}
                />
              </dd>
            </div>
            <div className="specimen-metric">
              <dt>4-Task Macro</dt>
              <dd data-testid="metric-macro">
                <DecodeText
                  text={
                    displayedPoint.macro != null
                      ? `${displayedPoint.macro.toFixed(1)}%`
                      : 'Pending'
                  }
                  mode="metric"
                  trigger={`${displayedPoint.macro != null ? displayedPoint.macro.toFixed(1) : 'pending'}-${resetTick}`}
                />
              </dd>
            </div>
            <div className="specimen-metric">
              <dt>Long PPL</dt>
              <dd data-testid="metric-ppl">
                <DecodeText
                  text={`PPL ${displayedPoint.ppl.toFixed(2)}`}
                  mode="metric"
                  trigger={`PPL ${displayedPoint.ppl.toFixed(2)}-${resetTick}`}
                />
              </dd>
            </div>
          </dl>

          {activeGuide && (
            <div className="specimen-method-guide">
              <p className="specimen-method-explainer" data-testid="method-explainer">
                {activeGuide.explainer}
              </p>
              {(activeGuide.references.length > 0 || activeGuide.forthcomingNote) && (
                <div className="specimen-method-refs" data-testid="method-references">
                  {activeGuide.references.map((ref) => (
                    <a
                      key={ref.href}
                      href={ref.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="specimen-ref-link"
                    >
                      <span>{ref.label}</span>
                      <span className="voxel-arrow" aria-hidden="true">{'↗\uFE0E'}</span>
                    </a>
                  ))}
                  {activeGuide.references.length === 0 && activeGuide.forthcomingNote && (
                    <span className="specimen-ref-note">{activeGuide.forthcomingNote}</span>
                  )}
                </div>
              )}
            </div>
          )}

          {!activeGuide && <p className="specimen-inspector-note">{displayedPoint.note}</p>}
        </div>
      )}
    </section>
  );
}
