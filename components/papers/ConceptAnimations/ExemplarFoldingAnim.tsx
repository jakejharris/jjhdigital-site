'use client';

import ConceptFigure from './ConceptFigure';
import {
  easeInOutCubic,
  easeOutCubic,
  lerp,
  segProgress,
  type ConceptTimelineSpec,
} from './useConceptTimeline';

export const EXEMPLAR_FOLDING_SPEC: ConceptTimelineSpec = {
  id: 'exemplar-folding',
  figureNumber: 2,
  duration: 9.6,
  rest: 9.6,
  beats: [
    {
      label: 'Evict or average',
      start: 0.0,
      end: 3.15,
      caption:
        'Evict or average. Eviction discards repetition counts and unseen tokens, while averaging keys across positions cancels RoPE rotary phases.',
    },
    {
      label: 'Real exemplar + m_j',
      start: 3.2,
      end: 6.35,
      caption:
        "Real exemplar + m_j. Context Folding keeps one real token's unblurred RoPE vector per group and tracks exact integer multiplicity (m_1 = 4, m_2 = 1).",
    },
    {
      label: 'Frozen beta bias',
      start: 6.4,
      end: 9.6,
      caption:
        'Frozen beta bias. One document-fit scalar beta per KV head calibrates count weight before any query, beating no-replay H2O-Q4 by +17.86 pp on 16K M4C (H5).',
    },
  ],
  figcaption:
    'Figure 2. Fitting five tokens into two query-blind KV slots. Real-token exemplars preserve rotary phase while calibrated integer counts m_j preserve repetition mass.',
  ariaLabel:
    'Comparison of eviction, key merging RoPE cancellation, and Context Folding real-token exemplars with calibrated integer counts and frozen beta bias.',
};

const PHASE_ANGLES_DEG = [35, 110, 195, 280] as const;

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy - r * Math.sin(rad) };
}

function ExemplarFoldingWide({ t }: { t: number }) {
  const b1 = easeInOutCubic(segProgress(t, 0.15, 2.65));
  const b2 = easeInOutCubic(segProgress(t, 3.3, 5.9));
  const b3 = easeOutCubic(segProgress(t, 6.55, 8.95));

  const massCount = b2 < 0.05 ? 1 : Math.min(4, 1 + Math.round(b2 * 3));
  const colW = 208;
  const colX = [12, 236, 460] as const;

  return (
    <svg
      viewBox="0 0 680 284"
      width="100%"
      role="img"
      aria-label={EXEMPLAR_FOLDING_SPEC.ariaLabel}
      className="concept-svg"
    >
      {/* Panel A: Eviction */}
      <g transform={`translate(${colX[0]}, 8)`}>
        <rect x={0} y={0} width={colW} height={212} className="csvg-panel" />
        <text x={10} y={20} className="csvg-eyebrow">
          A · EVICTION (H2O-Q4)
        </text>
        <line x1={10} y1={28} x2={colW - 10} y2={28} className="csvg-hairline" />

        {/* 5 incoming tokens: 4 topic + 1 ID */}
        {[0, 1, 2, 3, 4].map((i) => {
          const isRare = i === 4;
          const dropped = i >= 1 && i <= 3;
          const tx = 14 + i * 37;
          const ty = dropped ? lerp(42, 74, b1) : 42;
          const opacity = dropped ? lerp(1, 0.25, b1) : 1;
          return (
            <g key={i} opacity={opacity}>
              <rect
                x={tx}
                y={ty}
                width={30}
                height={24}
                fill={isRare ? 'var(--paper-amber-wash)' : 'var(--homepage-background)'}
                stroke={isRare ? 'var(--homepage-accent)' : 'var(--homepage-ink)'}
                strokeDasharray={dropped && b1 > 0.3 ? '3 2' : undefined}
                strokeWidth={1}
              />
              <text x={tx + 15} y={ty + 16} textAnchor="middle" className="csvg-label-xs">
                {isRare ? 'ID' : `T${i + 1}`}
              </text>
            </g>
          );
        })}

        {/* Retained 2 slots */}
        <text x={10} y={118} className="csvg-sub">
          2 retained slots:
        </text>
        <rect x={14} y={128} width={84} height={28} className="csvg-slot" />
        <text x={56} y={146} textAnchor="middle" className="csvg-label-xs">
          T1 (m lost)
        </text>
        <rect x={108} y={128} width={84} height={28} className="csvg-slot-dashed" />
        <text x={150} y={146} textAnchor="middle" className="csvg-sub">
          rare ID risky
        </text>

        <text x={10} y={182} className="csvg-sub">
          Count dropped permanently
        </text>
        <text x={10} y={198} className="csvg-mono-muted">
          16K no-replay M4C: 0.368
        </text>
      </g>

      {/* Panel B: Key Merging (Cosine) */}
      <g transform={`translate(${colX[1]}, 8)`}>
        <rect x={0} y={0} width={colW} height={212} className="csvg-panel" />
        <text x={10} y={20} className="csvg-eyebrow">
          B · KEY MERGE (COSINE)
        </text>
        <line x1={10} y1={28} x2={colW - 10} y2={28} className="csvg-hairline" />

        {/* Drafting circle r=28 */}
        <circle cx={104} cy={88} r={28} className="csvg-circle" />
        <line x1={72} y1={88} x2={136} y2={88} className="csvg-hairline" />
        <line x1={104} y1={56} x2={104} y2={120} className="csvg-hairline" />

        {/* 4 RoPE phase unit vectors */}
        {PHASE_ANGLES_DEG.map((deg) => {
          const p = polar(104, 88, 26, deg);
          return (
            <line
              key={deg}
              x1={104}
              y1={88}
              x2={p.x}
              y2={p.y}
              stroke="var(--homepage-ink)"
              strokeOpacity={lerp(0.65, 0.22, b1)}
              strokeWidth={1.25}
            />
          );
        })}

        {/* Collapsed 0.22 length resultant vector */}
        <line
          x1={104}
          y1={88}
          x2={104 + 28 * 0.22 * b1}
          y2={88 - 28 * 0.14 * b1}
          stroke="var(--homepage-body)"
          strokeWidth={2.5}
          opacity={b1}
        />
        <circle
          cx={104 + 28 * 0.22 * b1}
          cy={88 - 28 * 0.14 * b1}
          r={2.5}
          fill="var(--homepage-body)"
          opacity={b1}
        />

        <text x={104} y={136} textAnchor="middle" className="csvg-label-xs">
          ‖mean(k_RoPE)‖ = 0.22
        </text>
        <text x={10} y={166} className="csvg-sub">
          Averaging cancels RoPE phase
        </text>
        <text x={10} y={182} className="csvg-mono-muted">
          KVMerger 16K macro: 18.3%
        </text>
        <text x={10} y={198} className="csvg-mono-muted">
          D2O 16K macro: 21.2%
        </text>
      </g>

      {/* Panel C: Context Folding */}
      <g transform={`translate(${colX[2]}, 8)`}>
        <rect
          x={0}
          y={0}
          width={colW}
          height={212}
          className="csvg-panel-active"
          opacity={0.4 + 0.6 * Math.max(b2, b3)}
        />
        <text x={10} y={20} className="csvg-accent-eyebrow">
          C · CONTEXT FOLDING
        </text>
        <line x1={10} y1={28} x2={colW - 10} y2={28} className="csvg-hairline" />

        {/* Drafting circle preserving single real exemplar ray (full length 1.0 at 35 deg) */}
        <circle cx={60} cy={78} r={28} className="csvg-circle" />
        <line x1={28} y1={78} x2={92} y2={78} className="csvg-hairline" />
        <line x1={60} y1={46} x2={60} y2={110} className="csvg-hairline" />

        {/* Real token ray stays length 1.0 */}
        {(() => {
          const tip = polar(60, 78, 27 * (0.25 + 0.75 * b2), 35);
          return (
            <>
              <line
                x1={60}
                y1={78}
                x2={tip.x}
                y2={tip.y}
                stroke="var(--homepage-accent)"
                strokeWidth={2}
              />
              <circle cx={tip.x} cy={tip.y} r={3} fill="var(--homepage-accent)" />
            </>
          );
        })()}

        {/* Folding arcs from T2..T4 into Slot 1 */}
        {[0, 1, 2].map((k) => {
          const sx = 112 + k * 28;
          const sy = 50;
          return (
            <g key={k}>
              <path
                d={`M ${sx} ${sy + 14} C ${sx} 88, 128 84, 108 106`}
                fill="none"
                stroke="var(--paper-amber-ink)"
                strokeWidth={1}
                strokeDasharray="3 2"
                opacity={b2}
              />
              <rect
                x={sx - 10}
                y={sy - 6}
                width={20}
                height={18}
                className="csvg-slot"
                opacity={lerp(1, 0.45, b2)}
              />
              <text x={sx} y={sy + 7} textAnchor="middle" className="csvg-label-xs">
                T{k + 2}
              </text>
            </g>
          );
        })}

        {/* Slot 1 (real exemplar + integer mass) & Slot 2 (rare ID + CF-Witness) */}
        <rect
          x={10}
          y={116}
          width={92}
          height={42}
          fill="var(--paper-amber-wash)"
          stroke="var(--homepage-accent)"
          strokeWidth={1.25}
        />
        <text x={18} y={133} className="csvg-accent-num">
          Slot 1 · m_1={massCount}
        </text>
        <text x={18} y={149} className="csvg-sub">
          real k_1 · 24B
        </text>

        <rect x={110} y={116} width={88} height={42} className="csvg-slot" />
        <text x={118} y={133} className="csvg-label-xs">
          Slot 2 · ID
        </text>
        <text x={118} y={149} className="csvg-sub">
          m_2=1 · L0 cert
        </text>

        <text x={10} y={178} className="csvg-sub">
          Real RoPE phase (‖k‖ = 1.0)
        </text>
        <text x={10} y={196} className="csvg-mono-muted">
          CF-Witness: 0 twin deletions
        </text>
      </g>

      {/* Bottom Beat 3 Band: Calibrated Beta Bias Readout */}
      <g opacity={0.18 + 0.82 * b3}>
        <line x1={12} y1={230} x2={668} y2={230} className="csvg-hairline" />
        <text x={12} y={248} className="csvg-mono">
          bias_h(m_j) = log(1 + (m_j - 1) exp(beta_h))
        </text>
        <text x={668} y={248} textAnchor="end" className="csvg-accent-num">
          H5: +17.86 pp M4C vs no-replay H2O-Q4 (p_Holm = 0.00006)
        </text>

        {/* Bias bars */}
        <text x={12} y={270} className="csvg-sub">
          m_2 = 1 -&gt; +0.00
        </text>
        <rect x={120} y={261} width={14} height={10} className="csvg-track" />

        <text x={164} y={270} className="csvg-sub">
          m_1 = 4 -&gt; calibrated mass
        </text>
        <rect x={312} y={261} width={150} height={10} className="csvg-track" />
        <rect
          x={312}
          y={261}
          width={126 * b3}
          height={10}
          fill="var(--homepage-accent)"
        />
        <text x={474} y={270} className="csvg-sub">
          fit on document only, frozen pre-query
        </text>
      </g>
    </svg>
  );
}

function ExemplarFoldingNarrow({ t }: { t: number }) {
  const b1 = easeInOutCubic(segProgress(t, 0.15, 2.65));
  const b2 = easeInOutCubic(segProgress(t, 3.3, 5.9));
  const b3 = easeOutCubic(segProgress(t, 6.55, 8.95));
  const massCount = b2 < 0.05 ? 1 : Math.min(4, 1 + Math.round(b2 * 3));

  return (
    <svg
      viewBox="0 0 342 516"
      width="100%"
      role="img"
      aria-label={EXEMPLAR_FOLDING_SPEC.ariaLabel}
      className="concept-svg"
    >
      {/* Row 1: Eviction */}
      <g transform="translate(8, 8)">
        <rect x={0} y={0} width={326} height={144} className="csvg-panel" />
        <text x={10} y={20} className="csvg-eyebrow">
          A · EVICTION (H2O-Q4)
        </text>
        {[0, 1, 2, 3, 4].map((i) => {
          const dropped = i >= 1 && i <= 3;
          const isRare = i === 4;
          const tx = 12 + i * 60;
          const ty = dropped ? lerp(34, 52, b1) : 34;
          return (
            <g key={i} opacity={dropped ? lerp(1, 0.25, b1) : 1}>
              <rect
                x={tx}
                y={ty}
                width={50}
                height={24}
                fill={isRare ? 'var(--paper-amber-wash)' : 'var(--homepage-background)'}
                stroke={isRare ? 'var(--homepage-accent)' : 'var(--homepage-ink)'}
                strokeDasharray={dropped && b1 > 0.3 ? '3 2' : undefined}
              />
              <text x={tx + 25} y={ty + 16} textAnchor="middle" className="csvg-label-sm">
                {isRare ? 'ID' : `T${i + 1}`}
              </text>
            </g>
          );
        })}
        <text x={12} y={104} className="csvg-sub">
          Drops repeated counts &amp; unseen facts
        </text>
        <text x={12} y={124} className="csvg-mono-muted">
          16K no-replay M4C: 0.368
        </text>
      </g>

      {/* Row 2: Key Merge */}
      <g transform="translate(8, 168)">
        <rect x={0} y={0} width={326} height={144} className="csvg-panel" />
        <text x={10} y={20} className="csvg-eyebrow">
          B · KEY MERGE (COSINE)
        </text>
        <circle cx={62} cy={78} r={28} className="csvg-circle" />
        {PHASE_ANGLES_DEG.map((deg) => {
          const p = polar(62, 78, 26, deg);
          return (
            <line
              key={deg}
              x1={62}
              y1={78}
              x2={p.x}
              y2={p.y}
              stroke="var(--homepage-ink)"
              strokeOpacity={lerp(0.65, 0.24, b1)}
              strokeWidth={1.25}
            />
          );
        })}
        <line
          x1={62}
          y1={78}
          x2={62 + 8 * b1}
          y2={78 - 5 * b1}
          stroke="var(--homepage-body)"
          strokeWidth={2.5}
          opacity={b1}
        />
        <text x={110} y={66} className="csvg-label-sm">
          RoPE phase cancellation
        </text>
        <text x={110} y={86} className="csvg-sub">
          Mean vector shrinks to 0.22
        </text>
        <text x={110} y={108} className="csvg-mono-muted">
          KVMerger: 18.3% · D2O: 21.2%
        </text>
      </g>

      {/* Row 3: Context Folding + Beta Bias */}
      <g transform="translate(8, 328)">
        <rect x={0} y={0} width={326} height={180} className="csvg-panel-active" />
        <text x={10} y={20} className="csvg-accent-eyebrow">
          C · CONTEXT FOLDING (EXEMPLAR + m_j)
        </text>

        <circle cx={48} cy={66} r={24} className="csvg-circle" />
        {(() => {
          const tip = polar(48, 66, 23 * (0.25 + 0.75 * b2), 35);
          return (
            <>
              <line
                x1={48}
                y1={66}
                x2={tip.x}
                y2={tip.y}
                stroke="var(--homepage-accent)"
                strokeWidth={2}
              />
              <circle cx={tip.x} cy={tip.y} r={2.8} fill="var(--homepage-accent)" />
            </>
          );
        })()}

        <rect
          x={88}
          y={40}
          width={112}
          height={44}
          fill="var(--paper-amber-wash)"
          stroke="var(--homepage-accent)"
          strokeWidth={1.25}
        />
        <text x={96} y={58} className="csvg-accent-num">
          Slot 1 · m_1 = {massCount}
        </text>
        <text x={96} y={74} className="csvg-sub">
          real k_1 · 24B
        </text>

        <rect x={208} y={40} width={108} height={44} className="csvg-slot" />
        <text x={216} y={58} className="csvg-label-sm">
          Slot 2 · ID
        </text>
        <text x={216} y={74} className="csvg-sub">
          m_2 = 1 · cert
        </text>

        <g opacity={0.2 + 0.8 * b3}>
          <line x1={10} y1={100} x2={316} y2={100} className="csvg-hairline" />
          <text x={10} y={118} className="csvg-mono">
            bias = log(1 + (m_j - 1) exp(beta_h))
          </text>
          <rect x={10} y={128} width={306} height={10} className="csvg-track" />
          <rect
            x={10}
            y={128}
            width={236 * b3}
            height={10}
            fill="var(--homepage-accent)"
          />
          <text x={10} y={158} className="csvg-accent-num">
            H5: +17.86 pp M4C vs H2O-Q4
          </text>
          <text x={10} y={172} className="csvg-sub">
            no replay on either side (p_Holm = 0.00006)
          </text>
        </g>
      </g>
    </svg>
  );
}

export default function ExemplarFoldingAnim() {
  return (
    <ConceptFigure spec={EXEMPLAR_FOLDING_SPEC}>
      {({ t, mode }) =>
        mode === 'wide' ? <ExemplarFoldingWide t={t} /> : <ExemplarFoldingNarrow t={t} />
      }
    </ConceptFigure>
  );
}
