'use client';

import ConceptFigure from './ConceptFigure';
import {
  easeInOutCubic,
  easeOutCubic,
  lerp,
  segProgress,
  type ConceptTimelineSpec,
} from './useConceptTimeline';

export type ReplaySlotState = {
  readonly id: string;
  readonly label: string;
  readonly sub: string;
  readonly count: number;
  readonly kind: 'cluster' | 'pin' | 'survivor' | 'victim' | 'vacated' | 'reopened';
};

export type ReplayTransactionPhase = 'full_store' | 'victims_folded' | 'committed';

export type ReplayTransactionState = {
  readonly phase: ReplayTransactionPhase;
  readonly slots: readonly ReplaySlotState[];
  readonly totalFolded: number;
  readonly sumExpression: string;
};

/**
 * Single shared transaction state for Wide SVG, Narrow SVG, and unit tests.
 * Guarantees exact integer count conservation (sum of visible slot counts === N_folded = 12)
 * at every single timestamp t in [0, 9.6].
 */
export function computeReplayTransactionState(t: number): ReplayTransactionState {
  if (t < 7.2) {
    const slots: readonly ReplaySlotState[] = [
      { id: 'cluster_a', label: 'Cluster A', sub: 'm = 4', count: 4, kind: 'cluster' },
      { id: 'pin_p', label: 'Pin P', sub: 'm = 1 (pin)', count: 1, kind: 'pin' },
      { id: 'cluster_b', label: 'Cluster B', sub: 'm = 5', count: 5, kind: 'survivor' },
      { id: 'victim_1', label: 'Victim V1', sub: 'm = 1 (evict)', count: 1, kind: 'victim' },
      { id: 'victim_2', label: 'Victim V2', sub: 'm = 1 (evict)', count: 1, kind: 'victim' },
    ];
    return {
      phase: 'full_store',
      slots,
      totalFolded: 12,
      sumExpression: '4 + 1 + 5 + 1 + 1 = 12',
    };
  }

  if (t < 8.0) {
    // Victims V1 and V2 fold their counts (+2) into surviving Cluster B (5 -> 7) atomically.
    const slots: readonly ReplaySlotState[] = [
      { id: 'cluster_a', label: 'Cluster A', sub: 'm = 4', count: 4, kind: 'cluster' },
      { id: 'pin_p', label: 'Pin P', sub: 'm = 1 (pin)', count: 1, kind: 'pin' },
      { id: 'cluster_b', label: 'Cluster B', sub: 'm = 7 (+2 fold)', count: 7, kind: 'survivor' },
      { id: 'vacated_1', label: 'Slot 4', sub: 'folded → B', count: 0, kind: 'vacated' },
      { id: 'vacated_2', label: 'Slot 5', sub: 'folded → B', count: 0, kind: 'vacated' },
    ];
    return {
      phase: 'victims_folded',
      slots,
      totalFolded: 12,
      sumExpression: '4 + 1 + 7 = 12',
    };
  }

  // Atomic commit: reopen t_841 (m=1) and t_842 (m=1) while debiting Cluster B (7 -> 5).
  const slots: readonly ReplaySlotState[] = [
    { id: 'cluster_a', label: 'Cluster A', sub: 'm = 4', count: 4, kind: 'cluster' },
    { id: 'pin_p', label: 'Pin P', sub: 'm = 1 (pin)', count: 1, kind: 'pin' },
    { id: 'cluster_b', label: 'Cluster B', sub: 'm = 5 (7 → 5)', count: 5, kind: 'survivor' },
    { id: 't_841', label: 't_841 · m = 1', sub: 'verbatim', count: 1, kind: 'reopened' },
    { id: 't_842', label: 't_842 · m = 1', sub: 'verbatim', count: 1, kind: 'reopened' },
  ];
  return {
    phase: 'committed',
    slots,
    totalFolded: 12,
    sumExpression: '4 + 1 + 5 + 1 + 1 = 12',
  };
}

export const VERBATIM_REPLAY_SPEC: ConceptTimelineSpec = {
  id: 'verbatim-replay',
  figureNumber: 3,
  duration: 9.6,
  rest: 9.6,
  beats: [
    {
      label: '3B/tok ID ring',
      start: 0.0,
      end: 3.15,
      caption:
        'Inside the same byte cap, five occupied folded slots (N_folded = 12, excluding sinks and local window) sit alongside a 3 B/token raw-ID ring.',
    },
    {
      label: 'Query & slot guard',
      start: 3.2,
      end: 6.35,
      caption:
        'When a query matches a span of K = 2 tokens, the planner checks K ≤ M − P − U and K ≤ M − 1 across every head before modifying live KV.',
    },
    {
      label: 'Transactional reopen',
      start: 6.4,
      end: 9.6,
      caption:
        'Victim slots V1 and V2 fold into Cluster B (5 → 7), then reopening t_841 and t_842 debits two counts (7 → 5) atomically so folded multiplicity stays exact.',
    },
  ],
  figcaption:
    'Figure 3. Bounded verbatim replay with atomic count conservation across the folded store (Σ_j m_j = N_folded, excluding separately retained sinks and local window).',
  ariaLabel:
    'Bounded verbatim replay ring with slot-guard check K less than or equal to M minus P minus U and K less than or equal to M minus 1, folding two occupied victim slots into Cluster B and atomically reopening two verbatim singletons.',
};

const RING_TOKENS = ['t_839', 't_840', 't_841', 't_842', 't_843', 't_844', 't_845', 't_846'] as const;

function VerbatimReplayWide({ t }: { t: number }) {
  const b1 = easeOutCubic(segProgress(t, 0.1, 2.2));
  const b2 = easeInOutCubic(segProgress(t, 3.3, 5.8));
  const b3 = easeInOutCubic(segProgress(t, 6.5, 9.0));
  const tx = computeReplayTransactionState(t);

  // Uniform inner bounds: left = 24, right = 656 (width = 632)
  const slotW = 120;
  const slotGap = 8;

  return (
    <svg
      viewBox="0 0 680 280"
      width="100%"
      role="img"
      aria-label={VERBATIM_REPLAY_SPEC.ariaLabel}
      className="concept-svg"
    >
      {/* Outer Per-Session Byte Cap Frame */}
      <rect x={12} y={8} width={656} height={264} className="csvg-panel" />
      <text x={24} y={29} className="csvg-eyebrow">
        PER-SESSION BYTE CAP (FOLDED KV + 3L + 16 B REPLAY RING)
      </text>

      {/* Query pill with >= 8px clearance above header hairline */}
      <g opacity={b2}>
        <rect
          x={448}
          y={14}
          width={208}
          height={22}
          fill="var(--paper-amber-wash)"
          stroke="var(--homepage-accent)"
          strokeWidth={1}
        />
        <text x={552} y={29} textAnchor="middle" className="csvg-accent-sm">
          Query -&gt; reopen K = 2 tokens
        </text>
      </g>

      <line x1={24} y1={46} x2={656} y2={46} className="csvg-hairline" />

      {/* Live Folded Cache Slots (5 slots, exact left=24 to right=656) */}
      <text x={24} y={64} className="csvg-eyebrow">
        LIVE FOLDED KV SLOTS (M = 5, P = 1, U = 1)
      </text>

      <g opacity={0.3 + 0.7 * b1}>
        {tx.slots.map((slot, idx) => {
          const sx = 24 + idx * (slotW + slotGap);
          const isReopened = slot.kind === 'reopened';
          const isSurvivorActive = slot.kind === 'survivor' && tx.phase !== 'full_store';
          const isVacated = slot.kind === 'vacated';
          const fill = isReopened || isSurvivorActive
            ? 'var(--paper-amber-wash)'
            : isVacated
              ? 'transparent'
              : 'var(--homepage-background)';
          const stroke = isReopened
            ? 'var(--homepage-accent)'
            : isSurvivorActive
              ? 'var(--paper-amber-ink)'
              : 'var(--homepage-ink)';
          return (
            <g key={slot.id}>
              <rect
                x={sx}
                y={74}
                width={slotW}
                height={46}
                fill={fill}
                stroke={stroke}
                strokeOpacity={isReopened || isSurvivorActive ? 1 : 0.38}
                strokeDasharray={isVacated ? '4 3' : undefined}
                strokeWidth={isReopened ? 1.5 : 1}
              />
              <text
                x={sx + 8}
                y={93}
                className={isReopened ? 'csvg-accent-num' : 'csvg-label-sm'}
              >
                {slot.label}
              </text>
              <text
                x={sx + 8}
                y={110}
                className={isSurvivorActive ? 'csvg-accent-sm' : 'csvg-mono-muted'}
              >
                {slot.sub}
              </text>
            </g>
          );
        })}
      </g>

      {/* Orthogonal transfer tracks from ring [t_841, t_842] up into slots 4 & 5 */}
      <g opacity={b3}>
        <path
          d="M 218 166 L 218 136 L 468 136 L 468 122"
          fill="none"
          stroke="var(--homepage-accent)"
          strokeWidth={1.5}
        />
        <path
          d="M 298 166 L 298 146 L 596 146 L 596 122"
          fill="none"
          stroke="var(--homepage-accent)"
          strokeWidth={1.5}
        />
        <circle cx={lerp(218, 468, b3)} cy={136} r={3.5} fill="var(--homepage-accent)" />
        <circle cx={lerp(298, 596, b3)} cy={146} r={3.5} fill="var(--homepage-accent)" />
      </g>

      {/* Raw Token-ID Ring (8 cells cleanly aligned left=24 to right=656: 8*73 + 7*6.85 -> 8*72 + 7*8 = 632) */}
      <text x={24} y={162} className="csvg-eyebrow">
        RAW ID RING · 3B/TOK
      </text>
      <text x={656} y={162} textAnchor="end" className="csvg-sub">
        24-bit token-ID cells (3L + 16 B)
      </text>
      {RING_TOKENS.map((tok, idx) => {
        const rx = 24 + idx * 80;
        const isMatched = idx === 2 || idx === 3;
        return (
          <g key={tok}>
            <rect
              x={rx}
              y={170}
              width={72}
              height={28}
              fill={
                isMatched && b2 > 0.25 ? 'var(--paper-amber-wash)' : 'var(--homepage-background)'
              }
              stroke={isMatched && b2 > 0.25 ? 'var(--homepage-accent)' : 'var(--homepage-ink)'}
              strokeOpacity={isMatched && b2 > 0.25 ? 1 : 0.35}
              strokeWidth={isMatched && b2 > 0.25 ? 1.5 : 1}
            />
            <text
              x={rx + 36}
              y={188}
              textAnchor="middle"
              className={isMatched && b2 > 0.25 ? 'csvg-accent-num' : 'csvg-mono-muted'}
            >
              {tok}
            </text>
          </g>
        );
      })}

      {/* Bottom Footer: Guard Pill (below ring, unobstructed) + Exact Folded Conservation Readout */}
      <line x1={24} y1={214} x2={656} y2={214} className="csvg-hairline" />
      <g opacity={0.25 + 0.75 * b2}>
        <rect
          x={24}
          y={226}
          width={254}
          height={28}
          fill="var(--homepage-background)"
          stroke="var(--homepage-accent)"
          strokeWidth={1}
        />
        <text x={34} y={244} className="csvg-accent-sm">
          K = 2 ≤ M − P − U, K ≤ M − 1 ✓
        </text>
      </g>

      <text x={656} y={244} textAnchor="end" className="csvg-mono">
        Σ_j m_j: {tx.sumExpression} (N_folded)
      </text>
    </svg>
  );
}

function VerbatimReplayNarrow({ t }: { t: number }) {
  const b1 = easeOutCubic(segProgress(t, 0.1, 2.2));
  const b2 = easeInOutCubic(segProgress(t, 3.3, 5.8));
  const b3 = easeInOutCubic(segProgress(t, 6.5, 9.0));
  const tx = computeReplayTransactionState(t);

  return (
    <svg
      viewBox="0 0 342 440"
      width="100%"
      role="img"
      aria-label={VERBATIM_REPLAY_SPEC.ariaLabel}
      className="concept-svg"
    >
      <rect x={8} y={8} width={326} height={424} className="csvg-panel" />
      <text x={18} y={26} className="csvg-eyebrow">
        LIVE FOLDED SLOTS (M = 5, N_FOLDED = 12)
      </text>

      {/* First 3 slots: Cluster A, Pin P, Cluster B */}
      <g opacity={0.3 + 0.7 * b1}>
        {tx.slots.slice(0, 3).map((slot, idx) => {
          const sx = 18 + idx * 104;
          const isSurvivorActive = slot.kind === 'survivor' && tx.phase !== 'full_store';
          return (
            <g key={slot.id}>
              <rect
                x={sx}
                y={36}
                width={98}
                height={44}
                fill={isSurvivorActive ? 'var(--paper-amber-wash)' : 'var(--homepage-background)'}
                stroke={isSurvivorActive ? 'var(--paper-amber-ink)' : 'var(--homepage-ink)'}
                strokeOpacity={isSurvivorActive ? 1 : 0.38}
                strokeWidth={1.1}
              />
              <text x={sx + 6} y={54} className="csvg-label-sm">
                {slot.label}
              </text>
              <text
                x={sx + 6}
                y={71}
                className={isSurvivorActive ? 'csvg-accent-sm' : 'csvg-mono-muted'}
              >
                {slot.sub}
              </text>
            </g>
          );
        })}

        {/* Bottom 2 slots: Victims -> Vacated -> Reopened Singletons */}
        {tx.slots.slice(3, 5).map((slot, idx) => {
          const sx = 18 + idx * 156;
          const isReopened = slot.kind === 'reopened';
          const isVacated = slot.kind === 'vacated';
          return (
            <g key={slot.id}>
              <rect
                x={sx}
                y={90}
                width={150}
                height={42}
                fill={isReopened ? 'var(--paper-amber-wash)' : isVacated ? 'transparent' : 'var(--homepage-background)'}
                stroke={isReopened ? 'var(--homepage-accent)' : 'var(--homepage-ink)'}
                strokeOpacity={isReopened ? 1 : 0.38}
                strokeDasharray={isVacated ? '4 3' : undefined}
                strokeWidth={isReopened ? 1.5 : 1}
              />
              <text
                x={sx + 8}
                y={108}
                className={isReopened ? 'csvg-accent-num' : 'csvg-label-sm'}
              >
                {slot.label}
              </text>
              <text x={sx + 8} y={124} className="csvg-sub">
                {slot.sub}
              </text>
            </g>
          );
        })}
      </g>

      {/* Query Banner */}
      <g opacity={b2}>
        <rect
          x={18}
          y={146}
          width={306}
          height={46}
          fill="var(--paper-amber-wash)"
          stroke="var(--homepage-accent)"
          strokeWidth={1}
        />
        <text x={28} y={165} className="csvg-accent-sm">
          Query -&gt; reopen K = 2 tokens
        </text>
        <text x={28} y={183} className="csvg-mono">
          K = 2 ≤ M − P − U, K ≤ M − 1 ✓
        </text>
      </g>

      {/* 3B/tok Ring (2 rows of 4, exact left=18 to right=324) */}
      <text x={18} y={214} className="csvg-eyebrow">
        RAW TOKEN-ID RING (3L + 16 B)
      </text>
      {RING_TOKENS.map((tok, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const rx = 18 + col * 78;
        const ry = 224 + row * 36;
        const isMatched = idx === 2 || idx === 3;
        return (
          <g key={tok}>
            <rect
              x={rx}
              y={ry}
              width={72}
              height={28}
              fill={
                isMatched && b2 > 0.25 ? 'var(--paper-amber-wash)' : 'var(--homepage-background)'
              }
              stroke={isMatched && b2 > 0.25 ? 'var(--homepage-accent)' : 'var(--homepage-ink)'}
              strokeOpacity={isMatched && b2 > 0.25 ? 1 : 0.35}
              strokeWidth={isMatched && b2 > 0.25 ? 1.5 : 1}
            />
            <text
              x={rx + 36}
              y={ry + 18}
              textAnchor="middle"
              className={isMatched && b2 > 0.25 ? 'csvg-accent-num' : 'csvg-mono-muted'}
            >
              {tok}
            </text>
          </g>
        );
      })}

      {/* Conservation Footer */}
      <line x1={18} y1={312} x2={324} y2={312} className="csvg-hairline" />
      <text x={18} y={336} className="csvg-mono">
        Σ_j m_j: {tx.sumExpression}
      </text>
      <text x={18} y={358} className="csvg-sub">
        Exact folded multiplicity (N_folded) in every head
      </text>
      <text x={18} y={384} className="csvg-sub" opacity={0.45 + 0.55 * b3}>
        Excludes separately retained sinks &amp; local window
      </text>
    </svg>
  );
}

export default function VerbatimReplayAnim() {
  return (
    <ConceptFigure
      spec={VERBATIM_REPLAY_SPEC}
      figcaptionNode={
        <>
          Figure 3. Bounded verbatim replay with atomic count conservation across the folded store (
          Σ<sub>j</sub> <i>m</i>
          <sub>j</sub> = <i>N</i>
          <sub>folded</sub>, excluding separately retained sinks and local window).
        </>
      }
    >
      {({ t, mode }) =>
        mode === 'wide' ? <VerbatimReplayWide t={t} /> : <VerbatimReplayNarrow t={t} />
      }
    </ConceptFigure>
  );
}
