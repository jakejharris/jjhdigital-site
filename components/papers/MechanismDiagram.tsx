'use client';

import { useCallback, useRef, useState, type KeyboardEvent } from 'react';
import DecodeText from './DecodeText';

type StageId = 'mass-store' | 'phase-readout' | 'atoms-replay';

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
    label: 'Mass Store + RHT-Q4',
    headline: 'Pack KV vectors into 4-bit Hadamard slots without losing softmax weight',
    caption:
      'Randomized Hadamard rotation spreads outlier energy before 4-bit quantization. Each merged slot carries its exact integer multiplicity n_i as a +log(n_i) Boltzmann bias so merged tokens keep their full vote in attention.',
    metrics: [
      { label: 'Strict Bytes (4K)', value: '7.19x (20.1 MiB)' },
      { label: 'Strict Bytes (16K)', value: '8.19x (70.4 MiB)' },
      { label: 'Learned Params', value: '0 (zero retraining)' },
    ],
  },
  {
    id: 'phase-readout',
    index: '02',
    label: 'RoPE Phase & Bessel',
    headline: 'Model RoPE phase spread instead of letting cosine merges cancel it',
    caption:
      'High-frequency RoPE keys rotate rapidly across positions. Naive post-RoPE cosine averaging (KVMerger) cancels opposite phases toward zero, collapsing retrieval. CF2 models dispersion via quenched Fenton-Wilkinson + 4-band Bessel readout, calibrated strictly from the document.',
    metrics: [
      { label: 'CF2 4K Sealed', value: '78.0% macro · 11.81 PPL' },
      { label: 'KVMerger 4K', value: '21.2% macro · 15.43 PPL' },
      { label: 'Query Leakage', value: 'Zero (doc-only fit)' },
    ],
  },
  {
    id: 'atoms-replay',
    index: '03',
    label: 'Pinned Atoms-Win Replay',
    headline: 'Re-materialize rare verbatim spans on demand while conserving mass',
    caption:
      'A tiny bounded token-ID tape rides inside the same strict byte budget. When a query targets a rare needle, those tokens replay into pinned n=1 slots and subtract their count from the parent cluster so total mass stays exact.',
    metrics: [
      { label: '4K S-NIAH Recall', value: '100.0% (24/24)' },
      { label: '4K MK-NIAH Ovf.', value: '79.2% exact' },
      { label: 'Mass Conservation', value: 'Exact (n -> n-k + k·1)' },
    ],
  },
];

type MechanismDiagramProps = {
  headingClassName?: string;
};

export default function MechanismDiagram({ headingClassName }: MechanismDiagramProps) {
  const [stageIndex, setStageIndex] = useState(0);
  const [switchTick, setSwitchTick] = useState(0);
  const [phaseMode, setPhaseMode] = useState<'cf2' | 'naive'>('cf2');
  const [replayActive, setReplayActive] = useState(true);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeStage = STAGES[stageIndex];

  const selectStage = useCallback((nextIndex: number, focusTab = false) => {
    setStageIndex(nextIndex);
    setSwitchTick((t) => t + 1);
    if (focusTab) {
      tabRefs.current[nextIndex]?.focus();
    }
  }, []);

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
      className="mechanism-section"
      aria-labelledby="mechanism-heading"
      data-testid="mechanism-diagram"
    >
      <div className="paper-section-head">
        <h2
          id="mechanism-heading"
          className={
            headingClassName ? `paper-section-title ${headingClassName}` : 'paper-section-title'
          }
        >
          How Context Folding 2.0 works
        </h2>
        <p className="paper-section-note">
          Three zero-parameter mechanisms behind the sealed 4K and 16K jump. Step through each
          stage or compare against naive cosine merging.
        </p>
      </div>

      <div className="mechanism-tablist" role="tablist" aria-label="Context Folding 2.0 mechanism stages">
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

      <div className="mechanism-plate" role="tabpanel" aria-label={activeStage.label}>
        <div className="mechanism-plate-head">
          <div>
            <h3 className="mechanism-headline">{activeStage.headline}</h3>
            <p className="mechanism-caption">{activeStage.caption}</p>
          </div>

          {activeStage.id === 'phase-readout' && (
            <div className="mechanism-toggle" role="group" aria-label="Compare phase handling">
              <button
                type="button"
                data-testid="phase-mode-cf2"
                aria-pressed={phaseMode === 'cf2'}
                className={phaseMode === 'cf2' ? 'specimen-btn is-active' : 'specimen-btn'}
                onClick={() => setPhaseMode('cf2')}
              >
                CF2 Bessel
              </button>
              <button
                type="button"
                data-testid="phase-mode-naive"
                aria-pressed={phaseMode === 'naive'}
                className={phaseMode === 'naive' ? 'specimen-btn is-active' : 'specimen-btn'}
                onClick={() => setPhaseMode('naive')}
              >
                KVMerger Cosine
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
                onClick={() => setReplayActive(true)}
              >
                Query Replay: On
              </button>
              <button
                type="button"
                data-testid="replay-mode-off"
                aria-pressed={!replayActive}
                className={!replayActive ? 'specimen-btn is-active' : 'specimen-btn'}
                onClick={() => setReplayActive(false)}
              >
                Folded Only
              </button>
            </div>
          )}
        </div>

        <div className="mechanism-canvas">
          {activeStage.id === 'mass-store' && <MassStoreSvg />}
          {activeStage.id === 'phase-readout' && <PhaseReadoutSvg mode={phaseMode} />}
          {activeStage.id === 'atoms-replay' && <AtomsReplaySvg replayActive={replayActive} />}
        </div>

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

function MassStoreSvg() {
  const inputTokens = [
    { x: 24, y: 42, label: 't1', group: 0 },
    { x: 24, y: 74, label: 't2', group: 0 },
    { x: 24, y: 106, label: 't3', group: 0 },
    { x: 24, y: 138, label: 't4', group: 0 },
    { x: 24, y: 184, label: 'ID', group: 1 },
    { x: 24, y: 226, label: 't6', group: 2 },
    { x: 24, y: 258, label: 't7', group: 2 },
  ];

  const slots = [
    { y: 66, n: 4, logN: '+1.39', tag: 'Cluster A', accent: false, barW: 112 },
    { y: 164, n: 1, logN: '+0.00', tag: 'Pinned Atom', accent: true, barW: 48 },
    { y: 236, n: 7, logN: '+1.95', tag: 'Cluster B', accent: false, barW: 152 },
  ];

  return (
    <svg
      viewBox="0 0 760 300"
      className="mechanism-svg"
      role="img"
      aria-label="Diagram showing BF16 KV tokens rotated with RHT-Q4 into 4-bit slots with integer multiplicity n_i and log(n_i) Boltzmann softmax bias"
    >
      {/* Column labels */}
      <text x="24" y="22" className="msvg-kicker">
        1. BF16 KV STREAM (100% RAM)
      </text>
      <text x="248" y="22" className="msvg-kicker">
        2. RHT-Q4 PACK (15% BYTES)
      </text>
      <text x="536" y="22" className="msvg-kicker">
        3. +LOG(N_I) SOFTMAX VOTE
      </text>

      {/* Connector lines */}
      <g className="msvg-lines">
        <path d="M 104 54 C 170 54, 185 88, 248 88" />
        <path d="M 104 86 C 170 86, 185 88, 248 88" />
        <path d="M 104 118 C 170 118, 185 88, 248 88" />
        <path d="M 104 150 C 170 150, 185 88, 248 88" />
        <path d="M 104 196 C 170 196, 185 186, 248 186" className="is-accent" />
        <path d="M 104 238 C 170 238, 185 258, 248 258" />
        <path d="M 104 270 C 170 270, 185 258, 248 258" />
      </g>

      {/* Input token boxes */}
      {inputTokens.map((tok) => (
        <g key={tok.label}>
          <rect
            x={tok.x}
            y={tok.y}
            width="80"
            height="24"
            className={tok.group === 1 ? 'msvg-box is-accent' : 'msvg-box'}
          />
          <text x={tok.x + 10} y={tok.y + 16} className="msvg-mono">
            {tok.label} · BF16
          </text>
        </g>
      ))}

      {/* RHT-Q4 rotation badge */}
      <rect x="148" y="128" width="72" height="32" className="msvg-badge" />
      <text x="184" y="148" textAnchor="middle" className="msvg-mono-strong">
        RHT-Q4
      </text>

      {/* Packed mass store slots + Boltzmann mass bars */}
      {slots.map((slot) => (
        <g key={slot.tag}>
          <rect
            x="248"
            y={slot.y}
            width="232"
            height="44"
            className={slot.accent ? 'msvg-slot is-accent' : 'msvg-slot'}
          />
          <text x="262" y={slot.y + 19} className="msvg-mono-strong">
            {slot.tag}
          </text>
          <text x="262" y={slot.y + 35} className="msvg-mono-muted">
            INT4 K/V · mass n = {slot.n}
          </text>
          <rect
            x="408"
            y={slot.y + 10}
            width="60"
            height="24"
            className={slot.accent ? 'msvg-chip is-accent' : 'msvg-chip'}
          />
          <text x="438" y={slot.y + 26} textAnchor="middle" className="msvg-mono-strong">
            n={slot.n}
          </text>

          {/* Arrow to softmax bias */}
          <line x1="480" y1={slot.y + 22} x2="532" y2={slot.y + 22} className="msvg-arrow-line" />

          {/* Softmax mass bar */}
          <rect x="536" y={slot.y + 8} width="196" height="28" className="msvg-bar-track" />
          <rect
            x="536"
            y={slot.y + 8}
            width={slot.barW}
            height="28"
            className={slot.accent ? 'msvg-bar-fill is-accent' : 'msvg-bar-fill'}
          />
          <text x="544" y={slot.y + 26} className="msvg-mono-strong">
            bias {slot.logN}
          </text>
        </g>
      ))}
    </svg>
  );
}

function PhaseReadoutSvg({ mode }: { mode: 'cf2' | 'naive' }) {
  const isCf2 = mode === 'cf2';
  // High-frequency RoPE token phase angles around a cluster (spread across opposite quadrants)
  const rawAngles = [-140, -52, 34, 128];
  const cx = 190;
  const cy = 156;
  const r = 82;

  const avgX =
    rawAngles.reduce((acc, deg) => acc + Math.cos((deg * Math.PI) / 180), 0) / rawAngles.length;
  const avgY =
    rawAngles.reduce((acc, deg) => acc + Math.sin((deg * Math.PI) / 180), 0) / rawAngles.length;

  const bands = [
    { name: 'Band 0 (Low freq)', cf2: 0.96, naive: 0.88 },
    { name: 'Band 1 (Mid-low)', cf2: 0.91, naive: 0.54 },
    { name: 'Band 2 (Mid-high)', cf2: 0.86, naive: 0.24 },
    { name: 'Band 3 (High freq)', cf2: 0.82, naive: 0.11 },
  ];

  return (
    <svg
      viewBox="0 0 760 300"
      className="mechanism-svg"
      role="img"
      aria-label={
        isCf2
          ? 'CF2 quenched Fenton-Wilkinson and 4-band Bessel readout preserving high-frequency RoPE attention amplitude'
          : 'Naive post-RoPE cosine merging cancelling high-frequency phase vectors toward zero'
      }
    >
      <text x="32" y="22" className="msvg-kicker">
        HIGH-FREQ ROPE PHASE CIRCLE (CLUSTER TOKENS)
      </text>
      <text x="396" y="22" className="msvg-kicker">
        4-BAND EFFECTIVE READOUT ENVELOPE ({isCf2 ? 'CF2 BESSEL' : 'KVMERGER COSINE'})
      </text>

      {/* Unit circle + crosshairs */}
      <circle cx={cx} cy={cy} r={r} className="msvg-circle" />
      <line x1={cx - r - 12} y1={cy} x2={cx + r + 12} y2={cy} className="msvg-axis" />
      <line x1={cx} y1={cy - r - 12} x2={cx} y2={cy + r + 12} className="msvg-axis" />

      {/* Individual token RoPE phase vectors */}
      {rawAngles.map((deg, idx) => {
        const rad = (deg * Math.PI) / 180;
        const x2 = cx + Math.cos(rad) * r;
        const y2 = cy + Math.sin(rad) * r;
        return (
          <g key={deg}>
            <line x1={cx} y1={cy} x2={x2} y2={y2} className="msvg-phase-ray" />
            <circle cx={x2} cy={y2} r="3.5" className="msvg-phase-dot" />
            <text
              x={cx + Math.cos(rad) * (r + 16)}
              y={cy + Math.sin(rad) * (r + 16) + 4}
              textAnchor="middle"
              className="msvg-mono-muted"
            >
              k{idx + 1}
            </text>
          </g>
        );
      })}

      {/* Resultant amplitude: collapsed centroid (naive) vs Bessel-calibrated envelope (CF2) */}
      {isCf2 ? (
        <g>
          <circle cx={cx} cy={cy} r={r * 0.84} className="msvg-bessel-ring" />
          <line
            x1={cx}
            y1={cy}
            x2={cx + r * 0.72}
            y2={cy - r * 0.44}
            className="msvg-result-vec is-accent"
          />
          <circle cx={cx + r * 0.72} cy={cy - r * 0.44} r="5.5" className="msvg-result-dot is-accent" />
          <text x={cx} y="274" textAnchor="middle" className="msvg-mono-strong">
            Bessel + FW dispersion modeled · amplitude preserved
          </text>
        </g>
      ) : (
        <g>
          <line
            x1={cx}
            y1={cy}
            x2={cx + avgX * r}
            y2={cy + avgY * r}
            className="msvg-result-vec is-muted"
          />
          <circle cx={cx + avgX * r} cy={cy + avgY * r} r="5.5" className="msvg-result-dot is-muted" />
          <text x={cx} y="274" textAnchor="middle" className="msvg-mono-muted">
            Naive average cancels opposite phases (|k_bar| collapses)
          </text>
        </g>
      )}

      {/* 4-band readout bars */}
      {bands.map((b, i) => {
        const y = 58 + i * 52;
        const val = isCf2 ? b.cf2 : b.naive;
        const barW = Math.round(val * 328);
        return (
          <g key={b.name}>
            <text x="396" y={y} className="msvg-mono">
              {b.name}
            </text>
            <text x="724" y={y} textAnchor="end" className="msvg-mono-strong">
              {(val * 100).toFixed(0)}%
            </text>
            <rect x="396" y={y + 8} width="328" height="20" className="msvg-bar-track" />
            <rect
              x="396"
              y={y + 8}
              width={barW}
              height="20"
              className={isCf2 ? 'msvg-bar-fill is-accent' : 'msvg-bar-fill is-collapsed'}
            />
          </g>
        );
      })}

      <text x="396" y="274" className="msvg-mono-muted">
        {isCf2
          ? 'Doc-only (kappa_h, beta_h) fit · zero query leakage'
          : 'KVMerger 4K: 27.1% retr, 0% QA, 15.43 PPL'}
      </text>
    </svg>
  );
}

function AtomsReplaySvg({ replayActive }: { replayActive: boolean }) {
  return (
    <svg
      viewBox="0 0 760 300"
      className="mechanism-svg"
      role="img"
      aria-label="Diagram showing bounded token-ID tape replaying rare query-triggered spans into pinned n=1 slots while preserving total mass"
    >
      <text x="24" y="22" className="msvg-kicker">
        1. BOUNDED TOKEN-ID TAPE (TINY BYTE FOOTPRINT)
      </text>
      <text x="24" y="132" className="msvg-kicker">
        2. LIVE KV MASS STORE ({replayActive ? 'QUERY TRIGGERED -> ATOMS PINNED' : 'PRE-QUERY FOLDED STATE'})
      </text>

      {/* Token-ID Tape strip */}
      <rect x="24" y="38" width="712" height="54" className="msvg-slot" />
      {[
        { x: 38, txt: '... doc', hit: false },
        { x: 130, txt: 'batch', hit: false },
        { x: 214, txt: 'KEY-492', hit: true },
        { x: 318, txt: '= 8814', hit: true },
        { x: 416, txt: 'stored', hit: false },
        { x: 504, txt: 'across', hit: false },
        { x: 594, txt: 'region ...', hit: false },
      ].map((t) => (
        <g key={t.txt}>
          <rect
            x={t.x}
            y="49"
            width={t.hit ? 92 : 78}
            height="32"
            className={t.hit && replayActive ? 'msvg-chip is-accent' : 'msvg-box'}
          />
          <text
            x={t.x + (t.hit ? 46 : 39)}
            y="69"
            textAnchor="middle"
            className={t.hit && replayActive ? 'msvg-mono-strong' : 'msvg-mono'}
          >
            {t.txt}
          </text>
        </g>
      ))}

      {/* Replay arrows when active */}
      {replayActive && (
        <g className="msvg-lines">
          <path d="M 260 81 C 260 118, 430 116, 430 156" className="is-accent" />
          <path d="M 364 81 C 364 118, 594 116, 594 156" className="is-accent" />
        </g>
      )}

      {/* Folded cluster slot showing exact mass deduction */}
      <rect x="24" y="156" width="320" height="84" className="msvg-slot" />
      <text x="40" y="182" className="msvg-mono-strong">
        Folded Cluster #14 (RHT-Q4)
      </text>
      <text x="40" y="204" className="msvg-mono-muted">
        {replayActive
          ? '2 atoms deducted -> remaining mass n = 5'
          : 'Contains rare span inside merged cluster -> mass n = 7'}
      </text>
      <rect x="40" y="214" width="112" height="18" className="msvg-chip" />
      <text x="96" y="227" textAnchor="middle" className="msvg-mono-strong">
        {replayActive ? 'n = 5 (+1.61)' : 'n = 7 (+1.95)'}
      </text>

      {/* Pinned n=1 slots */}
      <rect
        x="376"
        y="156"
        width="170"
        height="84"
        className={replayActive ? 'msvg-slot is-accent' : 'msvg-slot is-dim'}
      />
      <text x="392" y="182" className="msvg-mono-strong">
        Pinned Slot A
      </text>
      <text x="392" y="204" className="msvg-mono-muted">
        {replayActive ? 'KEY-492 · verbatim' : 'Idle until query match'}
      </text>
      <text x="392" y="226" className="msvg-mono-strong">
        {replayActive ? 'n = 1 (exact KV)' : 'n = 0'}
      </text>

      <rect
        x="566"
        y="156"
        width="170"
        height="84"
        className={replayActive ? 'msvg-slot is-accent' : 'msvg-slot is-dim'}
      />
      <text x="582" y="182" className="msvg-mono-strong">
        Pinned Slot B
      </text>
      <text x="582" y="204" className="msvg-mono-muted">
        {replayActive ? '= 8814 · verbatim' : 'Idle until query match'}
      </text>
      <text x="582" y="226" className="msvg-mono-strong">
        {replayActive ? 'n = 1 (exact KV)' : 'n = 0'}
      </text>

      {/* Conservation ledger footer */}
      <text x="24" y="274" className="msvg-mono-strong">
        {replayActive
          ? 'Mass check: 5 (cluster) + 1 + 1 (pinned atoms) = 7 total tokens -> zero double-counting.'
          : 'Mass check: 7 (cluster) = 7 total tokens. Toggle Query Replay On to pin the rare span.'}
      </text>
    </svg>
  );
}
