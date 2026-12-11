'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  type Pareto3DEngineHandle,
} from './pareto3d-engine';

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

const SHORT_DATASET_LABELS: Record<string, string> = {
  qwen2_5_3b: 'Qwen2.5-3B · 4K (CFv2)',
  qwen2_5_3b_16k: 'Qwen2.5-3B · 16K (CFv2)',
  qwen2_5_7b: 'Qwen2.5-7B · 4K (CFv1)',
  qwen2_5_7b_8k: 'Qwen2.5-7B · 8K (CFv1)',
  qwen2_5_7b_16k: 'Qwen2.5-7B · 16K (CFv1)',
  smollm2_1_7b: 'SmolLM2-1.7B · 4K (CFv1)',
  smollm2_1_7b_8k: 'SmolLM2-1.7B · 8K (CFv1)',
};

function shortDatasetLabel(key: string, fullLabel: string): string {
  return SHORT_DATASET_LABELS[key] ?? fullLabel.split('(')[0].trim();
}

type Pareto3DFigureProps = {
  data: ParetoData;
};

export default function Pareto3DFigure({ data }: Pareto3DFigureProps) {
  const datasetKeys = useMemo(() => Object.keys(data.datasets), [data.datasets]);
  const [datasetKey, setDatasetKey] = useState(datasetKeys[0]);
  const activeDataset = data.datasets[datasetKey] ?? data.datasets[datasetKeys[0]];
  const defaultPoint = useMemo(
    () => activeDataset.points.find((p) => p.hero) ?? activeDataset.points[0] ?? null,
    [activeDataset],
  );

  const [preset, setPreset] = useState<CameraPreset>('hero');
  const [showVolume, setShowVolume] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [selectedPoint, setSelectedPoint] = useState<ParetoPoint | null>(defaultPoint);
  const [hoveredPoint, setHoveredPoint] = useState<ParetoPoint | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [activePalette, setActivePalette] = useState<number>(0);

  // Deterministic decode sweep counters per control / metric readout
  const [presetTick, setPresetTick] = useState(0);
  const [volumeTick, setVolumeTick] = useState(0);
  const [labelsTick, setLabelsTick] = useState(0);
  const [orbitTick, setOrbitTick] = useState(0);
  const [datasetTick, setDatasetTick] = useState(0);
  const [resetTick, setResetTick] = useState(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Pareto3DEngineHandle | null>(null);

  const displayedPoint = hoveredPoint ?? selectedPoint ?? defaultPoint;

  // Read any palette already active on <html> (for example, if navigated from /#147)
  useEffect(() => {
    const raw = document.documentElement.getAttribute('data-palette');
    const parsed = raw !== null ? Number(raw) : 0;
    if (Number.isInteger(parsed) && parsed >= 0) {
      setActivePalette(parsed);
    }
  }, []);

  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    const firstKey = Object.keys(data.datasets)[0];
    const firstDs = data.datasets[firstKey];
    const initialHero = firstDs?.points.find((p) => p.hero) ?? firstDs?.points[0] ?? null;

    try {
      const handle = mountPareto3DEngine(container, data, {
        dataset: firstKey,
        initialPreset: 'hero',
        showDominatedVolume: false,
        showLabels: true,
        autoOrbit: false,
        initialSelectedId: initialHero?.id ?? null,
        onSelect: (pt) => {
          setSelectedPoint(pt);
        },
        onHover: (pt) => {
          setHoveredPoint(pt);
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
  }, [data]);

  const handlePreset = useCallback((next: CameraPreset) => {
    setPreset(next);
    setPresetTick((t) => t + 1);
    engineRef.current?.setCameraPreset(next, true);
  }, []);

  const handleToggleVolume = useCallback(() => {
    setShowVolume((prev) => {
      const next = !prev;
      engineRef.current?.setDominatedVolumeVisible(next);
      return next;
    });
    setVolumeTick((t) => t + 1);
  }, []);

  const handleToggleLabels = useCallback(() => {
    setShowLabels((prev) => {
      const next = !prev;
      engineRef.current?.setLabelsVisible(next);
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

  const handleReset = useCallback(() => {
    setPreset('hero');
    setShowVolume(false);
    setShowLabels(true);
    setAutoOrbit(false);
    setHoveredPoint(null);
    setSelectedPoint(defaultPoint);
    setPresetTick((t) => t + 1);
    setResetTick((t) => t + 1);
    engineRef.current?.resetView();
  }, [defaultPoint]);

  const handleDatasetSwitch = useCallback(
    (nextKey: string) => {
      if (nextKey === datasetKey || !data.datasets[nextKey]) return;
      setDatasetKey(nextKey);
      setDatasetTick((t) => t + 1);
      const nextDs = data.datasets[nextKey];
      const matching = selectedPoint
        ? nextDs.points.find((p) => p.id === selectedPoint.id)
        : undefined;
      const nextPoint = matching ?? nextDs.points.find((p) => p.hero) ?? nextDs.points[0] ?? null;
      setHoveredPoint(null);
      setSelectedPoint(nextPoint);
      engineRef.current?.setDataset(nextKey);
    },
    [data.datasets, datasetKey, selectedPoint],
  );

  const handleSelectMethod = useCallback(
    (pointId: string) => {
      const pt = activeDataset.points.find((p) => p.id === pointId) ?? null;
      setHoveredPoint(null);
      setSelectedPoint(pt);
      engineRef.current?.selectPoint(pointId);
    },
    [activeDataset.points],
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

  return (
    <section className="specimen-figure" aria-label="Interactive 3D Pareto Frontier">
      {/* Top Specimen Bar: Benchmark (Model & Context) selector + Paper palette switcher */}
      <div className="specimen-bar">
        <div className="specimen-bar-group specimen-bar-datasets">
          <div className="specimen-bar-meta">
            <span className="specimen-bar-label" id="benchmark-selector-label">
              Benchmark · Model &amp; Context
            </span>
            <span className="specimen-bar-sub">
              {activeDataset.sampleCount ? `Sealed blind_test · N=${activeDataset.sampleCount}` : 'Sealed blind_test'}
            </span>
          </div>
          <div
            className="specimen-datasets"
            role={datasetKeys.length > 1 ? 'tablist' : undefined}
            aria-labelledby="benchmark-selector-label"
          >
            {datasetKeys.length === 1 ? (
              <span className="specimen-dataset-badge">
                <span className="voxel-dot" aria-hidden="true" />
                <span>{activeDataset.label}</span>
              </span>
            ) : (
              datasetKeys.map((key) => {
                const ds = data.datasets[key];
                const isActive = key === datasetKey;
                const isCfv2 = ds.points.some((p) => p.id.startsWith('cf2_'));
                const tierClass = isCfv2 ? 'is-cfv2' : 'is-cfv1';
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    data-dataset={key}
                    data-series={isCfv2 ? 'cfv2' : 'cfv1'}
                    aria-selected={isActive}
                    title={ds.label}
                    className={`specimen-btn ${tierClass}${isActive ? ' is-active' : ''}`}
                    onClick={(e) => {
                      handleDatasetSwitch(key);
                      const reduced =
                        typeof window !== 'undefined' &&
                        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
                      e.currentTarget.scrollIntoView({
                        behavior: reduced ? 'auto' : 'smooth',
                        inline: 'nearest',
                        block: 'nearest',
                      });
                    }}
                  >
                    <DecodeText
                      text={shortDatasetLabel(key, ds.label)}
                      mode="control"
                      trigger={isActive ? datasetTick : 0}
                    />
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="specimen-bar-group specimen-bar-papers">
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

      {/* 3D Drafting Viewport */}
      <div className="p3d-frame" data-testid="pareto3d-frame">
        <div ref={stageRef} className="p3d-stage-host" hidden={webglError} />
        {webglError && (
          <div className="p3d-fallback" role="status">
            <p>
              WebGL is unavailable in this browser context. All sealed blind_test measurements are
              listed in the results table below.
            </p>
          </div>
        )}
      </div>

      {/* Controls Bar (all >= 44px touch targets, 1px hairline, tactile press-down) */}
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
          {activeDataset.dominatedBox && (
            <button
              type="button"
              data-testid="toggle-dominated-volume"
              aria-pressed={showVolume}
              className={showVolume ? 'specimen-btn is-active' : 'specimen-btn'}
              onClick={handleToggleVolume}
            >
              <span className="voxel-dot" aria-hidden="true" />
              <DecodeText
                text={showVolume ? 'Volume: On' : 'Volume: Off'}
                mode="control"
                trigger={volumeTick}
              />
            </button>
          )}

          <button
            type="button"
            data-testid="toggle-labels"
            aria-pressed={showLabels}
            className={showLabels ? 'specimen-btn is-active' : 'specimen-btn'}
            onClick={handleToggleLabels}
          >
            <DecodeText
              text={showLabels ? 'Labels: On' : 'Labels: Off'}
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
                {activeDataset.points.map((pt) => (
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
                  text={`${displayedPoint.memMib.toFixed(1)} MiB`}
                  mode="metric"
                  trigger={`${displayedPoint.memMib.toFixed(1)} MiB-${resetTick}`}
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

      <p className="specimen-caption">
        Drag to orbit, pinch or scroll to zoom, or tap any pillar to inspect. Hover or tap the
        frontier ridge to read its tradeoffs. Toggle Volume to highlight the dominated O(1) region.
      </p>
    </section>
  );
}
