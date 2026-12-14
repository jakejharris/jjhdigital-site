'use client';

import ConceptFigure from './ConceptFigure';
import {
  easeInOutCubic,
  easeOutCubic,
  lerp,
  segProgress,
  type ConceptTimelineSpec,
} from './useConceptTimeline';

export const PHASE_ANGLES_DEG = [35, 110, 195, 280] as const;

export type RopeMeanVector = {
  meanX: number;
  meanY: number;
  norm: number;
};

/**
 * Exact arithmetic mean of unit RoPE key vectors on the unit circle.
 * Both SVG geometry and displayed norm derive from this single function.
 */
export function computeRopeMeanVector(anglesDeg: readonly number[] = PHASE_ANGLES_DEG): RopeMeanVector {
  if (anglesDeg.length === 0) return { meanX: 0, meanY: 0, norm: 0 };
  let sumX = 0;
  let sumY = 0;
  for (const deg of anglesDeg) {
    const rad = (deg * Math.PI) / 180;
    sumX += Math.cos(rad);
    sumY += Math.sin(rad);
  }
  const meanX = sumX / anglesDeg.length;
  const meanY = sumY / anglesDeg.length;
  return {
    meanX,
    meanY,
    norm: Math.hypot(meanX, meanY),
  };
}

const ROPE_MEAN = computeRopeMeanVector(PHASE_ANGLES_DEG);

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
        'Eviction discards repetition counts and unseen tokens, while averaging keys across rotary positions cancels RoPE phases.',
    },
    {
      label: 'Real exemplar + mⱼ',
      start: 3.2,
      end: 6.35,
      caption:
        "Context Folding keeps one real token's unblurred RoPE vector per group and tracks exact integer multiplicity (m₁ = 4, m₂ = 1).",
    },
    {
      label: 'Frozen beta bias',
      start: 6.4,
      end: 9.6,
      caption:
        'One document-fit scalar beta per KV head scales repeated-group attention mass before any query arrives, leaving singletons at zero bias.',
    },
  ],
  figcaption:
    'Figure 2. Fitting the same five tokens (four repeated topic tokens T1-T4 plus one rare ID) into two query-blind KV slots.',
  ariaLabel:
    'Comparison of eviction, key merging RoPE phase cancellation with exact vector mean norm, and Context Folding real-token exemplars with calibrated integer counts.',
};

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

  // Shared source strip at top; use identical radius (vecR) for unit vectors and resultant mean.
  const circleR = 28;
  const vecR = circleR - 2;
  const meanTipX = 104 + vecR * ROPE_MEAN.meanX * b1;
  const meanTipY = 74 - vecR * ROPE_MEAN.meanY * b1;

  return (
    <svg
      viewBox="0 0 680 304"
      width="100%"
      role="img"
      aria-label={EXEMPLAR_FOLDING_SPEC.ariaLabel}
      className="concept-svg"
    >
      {/* Shared Source Input Strip above all three panels */}
      <text x={12} y={20} className="csvg-eyebrow">
        SHARED INPUT (5 TOKENS → 2 SLOTS)
      </text>
      {[0, 1, 2, 3, 4].map((i) => {
        const isRare = i === 4;
        const tx = 258 + i * 44;
        return (
          <g key={i}>
            <rect
              x={tx}
              y={6}
              width={36}
              height={22}
              fill={isRare ? 'var(--paper-amber-wash)' : 'var(--homepage-background)'}
              stroke={isRare ? 'var(--homepage-accent)' : 'var(--homepage-ink)'}
              strokeWidth={1}
            />
            <text x={tx + 18} y={21} textAnchor="middle" className="csvg-label-xs">
              {isRare ? 'ID' : `T${i + 1}`}
            </text>
          </g>
        );
      })}
      <text x={668} y={20} textAnchor="end" className="csvg-sub">
        4 repeated + 1 rare
      </text>

      {/* Panel A: Eviction */}
      <g transform={`translate(${colX[0]}, 38)`}>
        <rect x={0} y={0} width={colW} height={198} className="csvg-panel" />
        <text x={10} y={20} className="csvg-eyebrow">
          A · EVICTION
        </text>
        <line x1={10} y1={28} x2={colW - 10} y2={28} className="csvg-hairline" />

        {[0, 1, 2, 3, 4].map((i) => {
          const isRare = i === 4;
          const dropped = i >= 1 && i <= 3;
          const tx = 14 + i * 37;
          const ty = dropped ? lerp(42, 70, b1) : 42;
          const opacity = dropped ? lerp(1, 0.25, b1) : 1;
          return (
            <g key={i} opacity={opacity}>
              <rect
                x={tx}
                y={ty}
                width={30}
                height={22}
                fill={isRare ? 'var(--paper-amber-wash)' : 'var(--homepage-background)'}
                stroke={isRare ? 'var(--homepage-accent)' : 'var(--homepage-ink)'}
                strokeDasharray={dropped && b1 > 0.3 ? '3 2' : undefined}
                strokeWidth={1}
              />
              <text x={tx + 15} y={ty + 15} textAnchor="middle" className="csvg-label-xs">
                {isRare ? 'ID' : `T${i + 1}`}
              </text>
            </g>
          );
        })}

        <text x={10} y={114} className="csvg-sub">
          2 retained slots:
        </text>
        <rect x={12} y={124} width={88} height={28} className="csvg-slot" />
        <text x={56} y={142} textAnchor="middle" className="csvg-label-xs">
          T1 (m lost)
        </text>
        <rect x={108} y={124} width={88} height={28} className="csvg-slot-dashed" />
        <text x={152} y={142} textAnchor="middle" className="csvg-sub">
          rare ID risky
        </text>

        <text x={10} y={178} className="csvg-sub">
          Repetition count discarded
        </text>
      </g>

      {/* Panel B: Key Merging (Exact Mean Vector) */}
      <g transform={`translate(${colX[1]}, 38)`}>
        <rect x={0} y={0} width={colW} height={198} className="csvg-panel" />
        <text x={10} y={20} className="csvg-eyebrow">
          B · KEY MERGE (AVERAGE)
        </text>
        <line x1={10} y1={28} x2={colW - 10} y2={28} className="csvg-hairline" />

        <circle cx={104} cy={74} r={circleR} className="csvg-circle" />
        <line x1={72} y1={74} x2={136} y2={74} className="csvg-hairline" />
        <line x1={104} y1={42} x2={104} y2={106} className="csvg-hairline" />

        {PHASE_ANGLES_DEG.map((deg) => {
          const p = polar(104, 74, vecR, deg);
          return (
            <line
              key={deg}
              x1={104}
              y1={74}
              x2={p.x}
              y2={p.y}
              stroke="var(--homepage-ink)"
              strokeOpacity={lerp(0.65, 0.24, b1)}
              strokeWidth={1.25}
            />
          );
        })}

        {/* Exact resultant vector from ROPE_MEAN */}
        <line
          x1={104}
          y1={74}
          x2={meanTipX}
          y2={meanTipY}
          stroke="var(--homepage-ink)"
          strokeWidth={2.5}
          opacity={b1}
        />
        <circle cx={meanTipX} cy={meanTipY} r={2.5} fill="var(--homepage-ink)" opacity={b1} />

        <text x={104} y={124} textAnchor="middle" className="csvg-mono">
          ‖mean(k_RoPE)‖ = {ROPE_MEAN.norm.toFixed(3)}
        </text>
        <text x={10} y={158} className="csvg-sub">
          Opposite RoPE angles cancel
        </text>
        <text x={10} y={178} className="csvg-sub">
          Dot-product norm collapses
        </text>
      </g>

      {/* Panel C: Context Folding */}
      <g transform={`translate(${colX[2]}, 38)`}>
        <rect
          x={0}
          y={0}
          width={colW}
          height={198}
          className="csvg-panel-active"
          opacity={0.4 + 0.6 * Math.max(b2, b3)}
        />
        <text x={10} y={20} className="csvg-accent-eyebrow">
          C · CONTEXT FOLDING
        </text>
        <line x1={10} y1={28} x2={colW - 10} y2={28} className="csvg-hairline" />

        <circle cx={56} cy={72} r={26} className="csvg-circle" />
        <line x1={26} y1={72} x2={86} y2={72} className="csvg-hairline" />
        <line x1={56} y1={42} x2={56} y2={102} className="csvg-hairline" />

        {(() => {
          const tip = polar(56, 72, 25 * (0.25 + 0.75 * b2), PHASE_ANGLES_DEG[0]);
          return (
            <>
              <line
                x1={56}
                y1={72}
                x2={tip.x}
                y2={tip.y}
                stroke="var(--homepage-accent)"
                strokeWidth={2}
              />
              <circle cx={tip.x} cy={tip.y} r={3} fill="var(--homepage-accent)" />
            </>
          );
        })()}

        {[0, 1, 2].map((k) => {
          const sx = 112 + k * 28;
          const sy = 50;
          return (
            <g key={k}>
              <path
                d={`M ${sx} ${sy + 14} C ${sx} 84, 128 82, 106 104`}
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

        <rect
          x={8}
          y={112}
          width={96}
          height={42}
          fill="var(--paper-amber-wash)"
          stroke="var(--homepage-accent)"
          strokeWidth={1.25}
        />
        <text x={14} y={129} className="csvg-accent-sm">
          Slot 1 (m={massCount})
        </text>
        <text x={14} y={145} className="csvg-sub">
          real k_1 · 24B
        </text>

        <rect x={110} y={112} width={90} height={42} className="csvg-slot" />
        <text x={116} y={129} className="csvg-label-xs">
          Slot 2 · ID
        </text>
        <text x={116} y={145} className="csvg-sub">
          m=1 · L0 cert
        </text>

        <text x={10} y={178} className="csvg-sub">
          Exact RoPE phase (‖k‖ = 1.000)
        </text>
      </g>

      {/* Clean Centered Footer: Calibrated Count Bias Comparison Only */}
      <g opacity={0.18 + 0.82 * b3}>
        <line x1={12} y1={250} x2={668} y2={250} className="csvg-hairline" />
        <text x={340} y={268} textAnchor="middle" className="csvg-eyebrow">
          CALIBRATED LOGIT BIAS (FIT ON DOCUMENT ONLY, FROZEN PRE-QUERY)
        </text>

        <text x={82} y={291} className="csvg-sub">
          Singleton (m = 1): +0.00
        </text>
        <rect x={228} y={282} width={16} height={10} className="csvg-track" />

        <text x={282} y={291} className="csvg-sub">
          Folded group (m = 4):
        </text>
        <rect x={414} y={282} width={182} height={10} className="csvg-track" />
        <rect x={414} y={282} width={152 * b3} height={10} fill="var(--homepage-accent)" />
      </g>
    </svg>
  );
}

function ExemplarFoldingNarrow({ t }: { t: number }) {
  const b1 = easeInOutCubic(segProgress(t, 0.15, 2.65));
  const b2 = easeInOutCubic(segProgress(t, 3.3, 5.9));
  const b3 = easeOutCubic(segProgress(t, 6.55, 8.95));
  const massCount = b2 < 0.05 ? 1 : Math.min(4, 1 + Math.round(b2 * 3));

  const circleR = 26;
  const vecR = circleR - 2;
  const meanTipX = 56 + vecR * ROPE_MEAN.meanX * b1;
  const meanTipY = 74 - vecR * ROPE_MEAN.meanY * b1;

  return (
    <svg
      viewBox="0 0 342 504"
      width="100%"
      role="img"
      aria-label={EXEMPLAR_FOLDING_SPEC.ariaLabel}
      className="concept-svg"
    >
      {/* Row 1: Eviction */}
      <g transform="translate(8, 8)">
        <rect x={0} y={0} width={326} height={138} className="csvg-panel" />
        <text x={10} y={20} className="csvg-eyebrow">
          A · EVICTION (5 TOKENS → 2 SLOTS)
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
        <text x={12} y={108} className="csvg-sub">
          Drops repeated counts &amp; risks rare tokens
        </text>
      </g>

      {/* Row 2: Key Merge */}
      <g transform="translate(8, 160)">
        <rect x={0} y={0} width={326} height={132} className="csvg-panel" />
        <text x={10} y={20} className="csvg-eyebrow">
          B · KEY MERGE (AVERAGE)
        </text>
        <circle cx={56} cy={74} r={circleR} className="csvg-circle" />
        {PHASE_ANGLES_DEG.map((deg) => {
          const p = polar(56, 74, vecR, deg);
          return (
            <line
              key={deg}
              x1={56}
              y1={74}
              x2={p.x}
              y2={p.y}
              stroke="var(--homepage-ink)"
              strokeOpacity={lerp(0.65, 0.24, b1)}
              strokeWidth={1.25}
            />
          );
        })}
        <line
          x1={56}
          y1={74}
          x2={meanTipX}
          y2={meanTipY}
          stroke="var(--homepage-ink)"
          strokeWidth={2.5}
          opacity={b1}
        />
        <text x={104} y={62} className="csvg-label-sm">
          RoPE phase cancellation
        </text>
        <text x={104} y={84} className="csvg-mono">
          ‖mean(k_RoPE)‖ = {ROPE_MEAN.norm.toFixed(3)}
        </text>
        <text x={104} y={106} className="csvg-sub">
          Opposite angles erase norm
        </text>
      </g>

      {/* Row 3: Context Folding + Beta Bias */}
      <g transform="translate(8, 306)">
        <rect x={0} y={0} width={326} height={188} className="csvg-panel-active" />
        <text x={10} y={20} className="csvg-accent-eyebrow">
          C · CONTEXT FOLDING (EXEMPLAR + <tspan fontStyle="italic">m</tspan>
          <tspan dy="2" fontSize="8">
            j
          </tspan>
          <tspan dy="-2">)</tspan>
        </text>

        <circle cx={46} cy={66} r={24} className="csvg-circle" />
        {(() => {
          const tip = polar(46, 66, 23 * (0.25 + 0.75 * b2), PHASE_ANGLES_DEG[0]);
          return (
            <>
              <line
                x1={46}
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
          x={86}
          y={40}
          width={114}
          height={44}
          fill="var(--paper-amber-wash)"
          stroke="var(--homepage-accent)"
          strokeWidth={1.25}
        />
        <text x={94} y={58} className="csvg-accent-sm">
          Slot 1 (m={massCount})
        </text>
        <text x={94} y={74} className="csvg-sub">
          real k_1 · 24B
        </text>

        <rect x={208} y={40} width={108} height={44} className="csvg-slot" />
        <text x={216} y={58} className="csvg-label-sm">
          Slot 2 · ID
        </text>
        <text x={216} y={74} className="csvg-sub">
          m=1 · L0 cert
        </text>

        <g opacity={0.2 + 0.8 * b3}>
          <line x1={10} y1={102} x2={316} y2={102} className="csvg-hairline" />
          <text x={10} y={120} className="csvg-eyebrow">
            CALIBRATED BIAS (FROZEN PRE-QUERY)
          </text>
          <text x={10} y={140} className="csvg-sub">
            Singleton (m = 1): +0.00 · Group (m = 4):
          </text>
          <rect x={10} y={150} width={306} height={10} className="csvg-track" />
          <rect x={10} y={150} width={236 * b3} height={10} fill="var(--homepage-accent)" />
          <text x={10} y={176} className="csvg-sub">
            Exact RoPE phase (‖k‖ = 1.000)
          </text>
        </g>
      </g>
    </svg>
  );
}

export default function ExemplarFoldingAnim() {
  return (
    <ConceptFigure
      spec={EXEMPLAR_FOLDING_SPEC}
      stepLabels={[
        'Evict or average',
        <>
          Real exemplar + <i>m</i>
          <sub>j</sub>
        </>,
        'Frozen beta bias',
      ]}
    >
      {({ t, mode }) =>
        mode === 'wide' ? <ExemplarFoldingWide t={t} /> : <ExemplarFoldingNarrow t={t} />
      }
    </ConceptFigure>
  );
}
