'use client';

import ConceptFigure from './ConceptFigure';
import {
  easeInOutCubic,
  easeOutCubic,
  lerp,
  segProgress,
  type ConceptTimelineSpec,
} from './useConceptTimeline';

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
        '3B/tok ID ring. Inside the same session cap, a bounded ring stores raw token IDs at 3 bytes per token alongside folded KV slots (Sum m_j = 12).',
    },
    {
      label: 'Query & slot guard',
      start: 3.2,
      end: 6.35,
      caption:
        'Query & slot guard. When a query matches a span, the planner checks K <= M - P - U and K <= M - 1 across every head before modifying live KV.',
    },
    {
      label: 'Transactional reopen',
      start: 6.4,
      end: 9.6,
      caption:
        'Transactional reopen. Reopening two singleton tokens debits two counts from Cluster B (7 -> 5 + 1 + 1), keeping total integer multiplicity exact.',
    },
  ],
  figcaption:
    'Figure 3. Bounded verbatim replay. Raw token IDs (3L + 16 bytes) reopen exact spans on demand while debiting survivor counts to prevent double-counting.',
  ariaLabel:
    'Bounded verbatim replay ring with slot-guard check K <= M - P - U and transactional count conservation debiting Cluster B from 7 to 5 when reopening two singleton tokens.',
};

const RING_TOKENS = ['t_839', 't_840', 't_841', 't_842', 't_843', 't_844', 't_845', 't_846'] as const;

function VerbatimReplayWide({ t }: { t: number }) {
  const b1 = easeOutCubic(segProgress(t, 0.1, 2.2));
  const b2 = easeInOutCubic(segProgress(t, 3.3, 5.8));
  const b3 = easeInOutCubic(segProgress(t, 6.5, 9.0));

  const clusterBMass = b3 > 0.55 ? 5 : b3 > 0.25 ? 6 : 7;
  const reopenedCount = b3 > 0.55 ? 2 : b3 > 0.25 ? 1 : 0;
  const totalSum = 4 + 1 + clusterBMass + reopenedCount;

  return (
    <svg
      viewBox="0 0 680 264"
      width="100%"
      role="img"
      aria-label={VERBATIM_REPLAY_SPEC.ariaLabel}
      className="concept-svg"
    >
      {/* Outer Per-Session Byte Cap Frame */}
      <rect x={12} y={8} width={656} height={248} className="csvg-panel" />
      <text x={24} y={26} className="csvg-eyebrow">
        PER-SESSION BYTE CAP (FOLDED KV + 3L + 16 B REPLAY RING)
      </text>

      {/* Query badge (Beat 2+) */}
      <g opacity={b2}>
        <rect
          x={436}
          y={13}
          width={220}
          height={22}
          fill="var(--paper-amber-wash)"
          stroke="var(--homepage-accent)"
          strokeWidth={1}
        />
        <text x={546} y={28} textAnchor="middle" className="csvg-accent-sm">
          Query -&gt; reopen K = 2 tokens
        </text>
      </g>

      <line x1={24} y1={40} x2={656} y2={40} className="csvg-hairline" />

      {/* Left Zone: Live Folded Cache Slots */}
      <text x={24} y={58} className="csvg-eyebrow">
        LIVE FOLDED KV SLOTS (M = 5)
      </text>

      <g opacity={0.3 + 0.7 * b1}>
        {/* Cluster A */}
        <rect x={24} y={68} width={108} height={46} className="csvg-slot" />
        <text x={32} y={87} className="csvg-label-sm">
          Cluster A
        </text>
        <text x={32} y={104} className="csvg-mono-muted">
          m = 4
        </text>

        {/* Pin P */}
        <rect x={140} y={68} width={96} height={46} className="csvg-slot" />
        <text x={148} y={87} className="csvg-label-sm">
          Pin P
        </text>
        <text x={148} y={104} className="csvg-mono-muted">
          m = 1 (pin)
        </text>

        {/* Cluster B (debited 7 -> 5 on Beat 3) */}
        <rect
          x={244}
          y={68}
          width={120}
          height={46}
          fill={b3 > 0.25 ? 'var(--paper-amber-wash)' : 'var(--homepage-background)'}
          stroke={b3 > 0.25 ? 'var(--paper-amber-ink)' : 'var(--homepage-ink)'}
          strokeWidth={1.25}
        />
        <text x={252} y={87} className="csvg-label-sm">
          Cluster B
        </text>
        <text x={252} y={104} className="csvg-accent-num">
          m = {clusterBMass} {b3 > 0.5 ? '(7 -> 5)' : ''}
        </text>

        {/* Reopened Singleton Slots (Beat 3) */}
        <rect
          x={376}
          y={68}
          width={132}
          height={46}
          fill={b3 > 0.15 ? 'var(--paper-amber-wash)' : 'transparent'}
          stroke={b3 > 0.15 ? 'var(--homepage-accent)' : 'var(--homepage-ink)'}
          strokeDasharray={b3 > 0.15 ? undefined : '4 3'}
          strokeWidth={b3 > 0.15 ? 1.5 : 1}
          opacity={0.45 + 0.55 * b3}
        />
        <text x={384} y={87} className="csvg-accent-num" opacity={b3}>
          t_841 · m = 1
        </text>
        <text x={384} y={104} className="csvg-sub" opacity={b3}>
          verbatim singleton
        </text>

        <rect
          x={516}
          y={68}
          width={132}
          height={46}
          fill={b3 > 0.45 ? 'var(--paper-amber-wash)' : 'transparent'}
          stroke={b3 > 0.45 ? 'var(--homepage-accent)' : 'var(--homepage-ink)'}
          strokeDasharray={b3 > 0.45 ? undefined : '4 3'}
          strokeWidth={b3 > 0.45 ? 1.5 : 1}
          opacity={0.45 + 0.55 * b3}
        />
        <text x={524} y={87} className="csvg-accent-num" opacity={b3}>
          t_842 · m = 1
        </text>
        <text x={524} y={104} className="csvg-sub" opacity={b3}>
          verbatim singleton
        </text>
      </g>

      {/* Orthogonal transfer tracks from ring [t_841, t_842] up into reopened slots */}
      <g opacity={b3}>
        <path
          d="M 220 170 L 220 140 L 442 140 L 442 116"
          fill="none"
          stroke="var(--homepage-accent)"
          strokeWidth={1.5}
        />
        <path
          d="M 298 170 L 298 148 L 582 148 L 582 116"
          fill="none"
          stroke="var(--homepage-accent)"
          strokeWidth={1.5}
        />
        <circle cx={lerp(220, 442, b3)} cy={140} r={3.5} fill="var(--homepage-accent)" />
        <circle cx={lerp(298, 582, b3)} cy={148} r={3.5} fill="var(--homepage-accent)" />
      </g>

      {/* Slot Guard Check Strip (Beat 2+) */}
      <g opacity={b2}>
        <rect
          x={24}
          y={128}
          width={182}
          height={28}
          fill="var(--homepage-background)"
          stroke="var(--homepage-accent)"
          strokeWidth={1}
        />
        <text x={32} y={146} className="csvg-accent-sm">
          Guard: K=2 &lt;= M-P-U [OK]
        </text>
      </g>

      {/* Raw Token-ID Ring (3L + 16 B) */}
      <text x={24} y={168} className="csvg-eyebrow">
        RAW ID RING · 3B/TOK
      </text>
      <text x={656} y={168} textAnchor="end" className="csvg-sub">
        24-bit token-ID cells (3L + 16 B)
      </text>
      {RING_TOKENS.map((tok, idx) => {
        const rx = 24 + idx * 78;
        const isMatched = idx === 2 || idx === 3;
        return (
          <g key={tok}>
            <rect
              x={rx}
              y={176}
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
              y={194}
              textAnchor="middle"
              className={isMatched && b2 > 0.25 ? 'csvg-accent-num' : 'csvg-mono-muted'}
            >
              {tok}
            </text>
          </g>
        );
      })}

      {/* Conservation & Confirmatory Stamp Footer */}
      <line x1={24} y1={218} x2={656} y2={218} className="csvg-hairline" />
      <text x={24} y={240} className="csvg-mono">
        {b3 > 0.55
          ? `Sum m_j: 4+1+5+1+1 = ${totalSum} (exact)`
          : `Sum m_j: 4+1+7 = ${totalSum} (exact)`}
      </text>
      <text x={656} y={240} textAnchor="end" className="csvg-accent-num" opacity={0.35 + 0.65 * b3}>
        16K Needle: 62/64 (0.969) · RULER-6 +13.24 pp (H6)
      </text>
    </svg>
  );
}

function VerbatimReplayNarrow({ t }: { t: number }) {
  const b1 = easeOutCubic(segProgress(t, 0.1, 2.2));
  const b2 = easeInOutCubic(segProgress(t, 3.3, 5.8));
  const b3 = easeInOutCubic(segProgress(t, 6.5, 9.0));
  const clusterBMass = b3 > 0.55 ? 5 : b3 > 0.25 ? 6 : 7;

  return (
    <svg
      viewBox="0 0 342 432"
      width="100%"
      role="img"
      aria-label={VERBATIM_REPLAY_SPEC.ariaLabel}
      className="concept-svg"
    >
      <rect x={8} y={8} width={326} height={416} className="csvg-panel" />
      <text x={18} y={26} className="csvg-eyebrow">
        LIVE FOLDED SLOTS (SAME CAP)
      </text>

      <g opacity={0.3 + 0.7 * b1}>
        <rect x={18} y={36} width={96} height={44} className="csvg-slot" />
        <text x={26} y={54} className="csvg-label-sm">
          Cluster A
        </text>
        <text x={26} y={71} className="csvg-mono-muted">
          m = 4
        </text>

        <rect x={122} y={36} width={88} height={44} className="csvg-slot" />
        <text x={130} y={54} className="csvg-label-sm">
          Pin P
        </text>
        <text x={130} y={71} className="csvg-mono-muted">
          m = 1
        </text>

        <rect
          x={218}
          y={36}
          width={106}
          height={44}
          fill={b3 > 0.25 ? 'var(--paper-amber-wash)' : 'var(--homepage-background)'}
          stroke={b3 > 0.25 ? 'var(--paper-amber-ink)' : 'var(--homepage-ink)'}
          strokeWidth={1.25}
        />
        <text x={226} y={54} className="csvg-label-sm">
          Cluster B
        </text>
        <text x={226} y={71} className="csvg-accent-num">
          m = {clusterBMass}
        </text>
      </g>

      {/* Reopened singleton slots */}
      <g opacity={0.35 + 0.65 * b3}>
        <rect
          x={18}
          y={92}
          width={148}
          height={40}
          fill={b3 > 0.2 ? 'var(--paper-amber-wash)' : 'transparent'}
          stroke="var(--homepage-accent)"
          strokeDasharray={b3 > 0.2 ? undefined : '4 3'}
          strokeWidth={1.25}
        />
        <text x={26} y={110} className="csvg-accent-num">
          Reopen t_841
        </text>
        <text x={26} y={125} className="csvg-sub">
          m = 1 (debited -1)
        </text>

        <rect
          x={176}
          y={92}
          width={148}
          height={40}
          fill={b3 > 0.45 ? 'var(--paper-amber-wash)' : 'transparent'}
          stroke="var(--homepage-accent)"
          strokeDasharray={b3 > 0.45 ? undefined : '4 3'}
          strokeWidth={1.25}
        />
        <text x={184} y={110} className="csvg-accent-num">
          Reopen t_842
        </text>
        <text x={184} y={125} className="csvg-sub">
          m = 1 (debited -1)
        </text>
      </g>

      {/* Slot Guard Banner */}
      <g opacity={b2}>
        <rect
          x={18}
          y={148}
          width={306}
          height={46}
          fill="var(--paper-amber-wash)"
          stroke="var(--homepage-accent)"
          strokeWidth={1}
        />
        <text x={28} y={167} className="csvg-accent-sm">
          Query -&gt; reopen K = 2 tokens
        </text>
        <text x={28} y={185} className="csvg-mono">
          Guard: K &lt;= M - P - U &amp; K &lt;= M - 1 [OK]
        </text>
      </g>

      {/* 3B/tok Ring (2 rows of 4) */}
      <text x={18} y={218} className="csvg-eyebrow">
        3L + 16 B RAW TOKEN-ID RING
      </text>
      {RING_TOKENS.map((tok, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const rx = 18 + col * 78;
        const ry = 228 + row * 36;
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

      {/* Conservation & Results Footer */}
      <line x1={18} y1={314} x2={324} y2={314} className="csvg-hairline" />
      <text x={18} y={336} className="csvg-mono">
        {b3 > 0.55 ? 'Sum m_j: 4+1+5+1+1 = 12' : 'Sum m_j: 4 + 1 + 7 = 12'}
      </text>
      <text x={18} y={356} className="csvg-sub">
        Exact integer multiplicity in every head
      </text>
      <text x={18} y={384} className="csvg-accent-num" opacity={0.35 + 0.65 * b3}>
        16K Needle: 62/64 (0.969)
      </text>
      <text x={18} y={404} className="csvg-sub" opacity={0.35 + 0.65 * b3}>
        16K RULER-6: +13.24 pp vs KeyDiff (H6)
      </text>
    </svg>
  );
}

export default function VerbatimReplayAnim() {
  return (
    <ConceptFigure spec={VERBATIM_REPLAY_SPEC}>
      {({ t, mode }) =>
        mode === 'wide' ? <VerbatimReplayWide t={t} /> : <VerbatimReplayNarrow t={t} />
      }
    </ConceptFigure>
  );
}
