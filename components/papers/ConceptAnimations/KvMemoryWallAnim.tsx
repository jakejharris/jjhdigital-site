'use client';

import ConceptFigure from './ConceptFigure';
import {
  easeInOutCubic,
  easeOutCubic,
  segProgress,
  type ConceptTimelineSpec,
} from './useConceptTimeline';

export const KV_MEMORY_WALL_SPEC: ConceptTimelineSpec = {
  id: 'kv-memory-wall',
  figureNumber: 1,
  duration: 9.0,
  rest: 9.0,
  beats: [
    {
      label: 'Linear KV growth',
      start: 0.0,
      end: 2.95,
      caption:
        'Linear KV growth. Every token appends fresh Key and Value tensors, reaching 576.0 MiB for one 16K BF16 session on Qwen2.5-3B.',
    },
    {
      label: '16-session wall',
      start: 3.0,
      end: 5.95,
      caption:
        '16-session wall. Multiplying linear KV growth across 16 concurrent sessions caps stock BF16 ERNIE-5.5 on four DGX Sparks at 40,960 tokens per session.',
    },
    {
      label: 'Strict 12.5% cap',
      start: 6.0,
      end: 9.0,
      caption:
        'Strict 12.5% cap. Context Folding locks one 71.99 MiB (8.00x) per-session byte cap covering Layer-0 BF16, RHT-Q4 exemplars, 24 B/slot counts, and the 3 B/token replay ring.',
    },
  ],
  figcaption:
    "Figure 1. Linear O(L) KV growth across tokens and sessions versus Context Folding's strict per-session byte ledger (15% cap at 4K, 12.5% cap at 16K).",
  ariaLabel:
    'Linear KV memory growth across 16K tokens and 16 sessions versus Context Folding strict 12.5 percent per-session byte ledger.',
};

const LEDGER_BLOCKS = [
  { id: 'l0', label: 'L0 BF16', frac: 0.2, tone: 'ink' },
  { id: 'q4', label: 'RHT-Q4 KV', frac: 0.36, tone: 'accent' },
  { id: 'mj', label: '24B/slot m_j', frac: 0.23, tone: 'amber' },
  { id: 'ring', label: '3B/tok ring', frac: 0.21, tone: 'ring' },
] as const;

const SESSION_INDICES = Array.from({ length: 16 }, (_, i) => i);

function KvMemoryWallWide({ t }: { t: number }) {
  const b1 = easeInOutCubic(segProgress(t, 0.1, 2.5));
  const b2 = easeOutCubic(segProgress(t, 3.15, 5.4));
  const b2Wall = easeOutCubic(segProgress(t, 4.6, 5.65));
  const b3 = easeOutCubic(segProgress(t, 6.15, 8.2));
  const b3Split = easeOutCubic(segProgress(t, 7.2, 8.75));

  const trackX = 16;
  const trackW = 520;
  const fullFillW = trackW * b1;
  const tokensShown = Math.round(16384 * b1);
  const mibShown = (576.0 * b1).toFixed(1);

  const capW = trackW * 0.125; // 65px exact 12.5%
  const capFillW = capW * b3;

  // Expanded callout bar for the 4 ledger sub-blocks beside the 12.5% cap
  const detailX = 148;
  const detailW = 516;
  let detailOffset = 0;

  return (
    <svg
      viewBox="0 0 680 248"
      width="100%"
      role="img"
      aria-label={KV_MEMORY_WALL_SPEC.ariaLabel}
      className="concept-svg"
    >
      {/* Band 1: Single Session Linear Growth */}
      <text x={trackX} y={19} className="csvg-eyebrow">
        SINGLE SESSION · QWEN2.5-3B · 16K
      </text>
      <text x={trackX + trackW} y={19} textAnchor="end" className="csvg-mono-muted">
        {tokensShown.toLocaleString('en-US')} / 16,384 tok
      </text>

      <rect x={trackX} y={28} width={trackW} height={24} className="csvg-track" />
      <rect x={trackX} y={28} width={fullFillW} height={24} className="csvg-bar-ink" />
      <text x={trackX + 8} y={44} className="csvg-label-sm">
        BF16 Full KV
      </text>
      <text x={trackX + trackW + 12} y={44} className="csvg-num">
        {mibShown} MiB
      </text>
      <text x={trackX + trackW + 12} y={56} className="csvg-sub">
        100% O(L)
      </text>

      {/* Band 2: 16 Concurrent Sessions (4x4 grid) */}
      <line x1={16} y1={70} x2={664} y2={70} className="csvg-hairline" />
      <text x={trackX} y={88} className="csvg-eyebrow">
        16 CONCURRENT SESSIONS · S = 16
      </text>
      <text
        x={664}
        y={88}
        textAnchor="end"
        className="csvg-accent-sm"
        opacity={0.35 + 0.65 * b2Wall}
      >
        STOCK BF16 CEILING · 40,960 TOK/SESSION
      </text>

      {SESSION_INDICES.map((idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const cellW = 122;
        const gapX = 10;
        const x = trackX + col * (cellW + gapX);
        const y = 98 + row * 12;
        const stagger = clampProgress(t, 3.1 + idx * 0.06, 4.9 + idx * 0.04);
        const w = (cellW - 8) * easeOutCubic(stagger);
        return (
          <g key={idx}>
            <rect x={x} y={y} width={cellW - 8} height={7} className="csvg-track" />
            <rect
              x={x}
              y={y}
              width={w}
              height={7}
              fill="var(--homepage-ink)"
              fillOpacity={0.22 + 0.28 * b2}
            />
          </g>
        );
      })}

      {/* 40K Wall line */}
      <line
        x1={trackX + 4 * 132 - 8}
        y1={94}
        x2={trackX + 4 * 132 - 8}
        y2={146}
        stroke="var(--homepage-accent)"
        strokeWidth={1.5}
        strokeDasharray="4 3"
        opacity={b2Wall}
      />
      <text
        x={trackX + 4 * 132 + 4}
        y={114}
        className="csvg-accent-num"
        opacity={b2Wall}
      >
        40K wall
      </text>
      <text x={trackX + 4 * 132 + 4} y={129} className="csvg-sub" opacity={b2Wall}>
        4x DGX Spark
      </text>
      <text x={trackX + 4 * 132 + 4} y={142} className="csvg-sub" opacity={b2Wall}>
        stock BF16
      </text>

      {/* Band 3: Strict 12.5% All-Buffer Session Ledger */}
      <line x1={16} y1={158} x2={664} y2={158} className="csvg-hairline" />
      <text x={trackX} y={176} className="csvg-eyebrow">
        CONTEXT FOLDING · ALL-BUFFER SESSION LEDGER
      </text>
      <text
        x={664}
        y={176}
        textAnchor="end"
        className="csvg-accent-sm"
        opacity={b3}
      >
        71.99 MiB · 12.5% (8.00x)
      </text>

      {/* True-to-scale 12.5% box on full 520px reference track */}
      <rect x={trackX} y={186} width={trackW} height={24} className="csvg-track-dashed" />
      <rect
        x={trackX}
        y={186}
        width={capFillW}
        height={24}
        fill="var(--paper-amber-wash)"
        stroke="var(--homepage-accent)"
        strokeWidth={1.5}
        opacity={b3}
      />
      <text
        x={trackX + capW / 2}
        y={202}
        textAnchor="middle"
        className="csvg-accent-num"
        opacity={b3}
      >
        12.5%
      </text>

      {/* Bracket connector from 12.5% box to expanded 4-part ledger */}
      <path
        d={`M ${trackX + capW + 4} 198 L ${detailX - 10} 198`}
        stroke="var(--homepage-accent)"
        strokeWidth={1}
        strokeDasharray="3 2"
        opacity={b3Split}
      />

      {/* Expanded 4-block ledger */}
      <g opacity={b3Split}>
        {LEDGER_BLOCKS.map((blk) => {
          const bw = Math.round(detailW * blk.frac);
          const x = detailX + detailOffset;
          detailOffset += bw;
          const fill =
            blk.tone === 'accent'
              ? 'var(--paper-amber-wash)'
              : blk.tone === 'amber'
                ? 'color-mix(in srgb, var(--paper-amber-ink) 16%, transparent)'
                : blk.tone === 'ring'
                  ? 'color-mix(in srgb, var(--homepage-accent) 16%, transparent)'
                  : 'color-mix(in srgb, var(--homepage-ink) 12%, transparent)';
          return (
            <g key={blk.id}>
              <rect
                x={x}
                y={186}
                width={bw - 2}
                height={24}
                fill={fill}
                stroke="var(--homepage-ink)"
                strokeOpacity={0.35}
                strokeWidth={1}
              />
              <text x={x + (bw - 2) / 2} y={202} textAnchor="middle" className="csvg-label-xs">
                {blk.label}
              </text>
            </g>
          );
        })}

        {/* One dimension bracket underneath */}
        <path
          d={`M ${detailX} 216 L ${detailX} 222 L ${detailX + detailW - 2} 222 L ${detailX + detailW - 2} 216`}
          fill="none"
          stroke="var(--homepage-ink)"
          strokeOpacity={0.45}
          strokeWidth={1}
        />
        <text x={detailX + detailW / 2} y={237} textAnchor="middle" className="csvg-sub">
          All four buffers accounted inside one strict per-session cap (zero hidden log)
        </text>
      </g>
    </svg>
  );
}

function KvMemoryWallNarrow({ t }: { t: number }) {
  const b1 = easeInOutCubic(segProgress(t, 0.1, 2.5));
  const b2 = easeOutCubic(segProgress(t, 3.15, 5.4));
  const b2Wall = easeOutCubic(segProgress(t, 4.6, 5.65));
  const b3 = easeOutCubic(segProgress(t, 6.15, 8.2));
  const b3Split = easeOutCubic(segProgress(t, 7.2, 8.75));

  const x0 = 12;
  const trackW = 294;
  const capW = Math.round(trackW * 0.125); // 37px
  const tokensShown = Math.round(16384 * b1);
  const mibShown = (576.0 * b1).toFixed(1);

  return (
    <svg
      viewBox="0 0 342 332"
      width="100%"
      role="img"
      aria-label={KV_MEMORY_WALL_SPEC.ariaLabel}
      className="concept-svg"
    >
      {/* Band 1 */}
      <text x={x0} y={18} className="csvg-eyebrow">
        SINGLE SESSION · QWEN2.5-3B · 16K
      </text>
      <rect x={x0} y={26} width={trackW} height={22} className="csvg-track" />
      <rect x={x0} y={26} width={trackW * b1} height={22} className="csvg-bar-ink" />
      <text x={x0 + 6} y={41} className="csvg-label-sm">
        BF16 Full KV · {tokensShown.toLocaleString('en-US')} tok
      </text>
      <text x={x0} y={64} className="csvg-num">
        {mibShown} MiB (100% O(L))
      </text>

      {/* Band 2: 16 sessions (8x2) */}
      <line x1={x0} y1={76} x2={330} y2={76} className="csvg-hairline" />
      <text x={x0} y={94} className="csvg-eyebrow">
        16 CONCURRENT SESSIONS · S = 16
      </text>

      {SESSION_INDICES.map((idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const cellW = 132;
        const x = x0 + col * 144;
        const y = 104 + row * 10;
        const stagger = clampProgress(t, 3.1 + idx * 0.06, 4.9 + idx * 0.04);
        return (
          <g key={idx}>
            <rect x={x} y={y} width={cellW} height={6} className="csvg-track" />
            <rect
              x={x}
              y={y}
              width={cellW * easeOutCubic(stagger)}
              height={6}
              fill="var(--homepage-ink)"
              fillOpacity={0.24 + 0.28 * b2}
            />
          </g>
        );
      })}

      <line
        x1={x0 + 278}
        y1={100}
        x2={x0 + 278}
        y2={184}
        stroke="var(--homepage-accent)"
        strokeWidth={1.5}
        strokeDasharray="4 3"
        opacity={b2Wall}
      />
      <text x={x0} y={198} className="csvg-accent-sm" opacity={b2Wall}>
        Stock BF16 wall: 40,960 tok/session (4x DGX Spark)
      </text>

      {/* Band 3 */}
      <line x1={x0} y1={210} x2={330} y2={210} className="csvg-hairline" />
      <text x={x0} y={228} className="csvg-eyebrow">
        CONTEXT FOLDING · STRICT 12.5% CAP
      </text>
      <rect x={x0} y={236} width={trackW} height={22} className="csvg-track-dashed" />
      <rect
        x={x0}
        y={236}
        width={capW * b3}
        height={22}
        fill="var(--paper-amber-wash)"
        stroke="var(--homepage-accent)"
        strokeWidth={1.5}
        opacity={b3}
      />
      <text x={x0 + capW + 10} y={251} className="csvg-accent-num" opacity={b3}>
        71.99 MiB (8.00x)
      </text>

      {/* 2x2 labeled ledger grid */}
      <g opacity={b3Split}>
        {LEDGER_BLOCKS.map((blk, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const x = x0 + col * 160;
          const y = 268 + row * 28;
          return (
            <g key={blk.id}>
              <rect
                x={x}
                y={y}
                width={152}
                height={22}
                fill={
                  blk.tone === 'accent'
                    ? 'var(--paper-amber-wash)'
                    : 'color-mix(in srgb, var(--homepage-ink) 8%, transparent)'
                }
                stroke="var(--homepage-ink)"
                strokeOpacity={0.32}
                strokeWidth={1}
              />
              <text x={x + 8} y={y + 15} className="csvg-label-sm">
                {blk.label}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function clampProgress(t: number, start: number, end: number): number {
  return segProgress(t, start, end);
}

export default function KvMemoryWallAnim() {
  return (
    <ConceptFigure spec={KV_MEMORY_WALL_SPEC}>
      {({ t, mode }) =>
        mode === 'wide' ? <KvMemoryWallWide t={t} /> : <KvMemoryWallNarrow t={t} />
      }
    </ConceptFigure>
  );
}
