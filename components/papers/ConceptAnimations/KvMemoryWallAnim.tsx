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
        'Every token appends fresh Key and Value tensors, reaching 576.0 MiB for one 16K BF16 session on Qwen2.5-3B.',
    },
    {
      label: '16-session wall',
      start: 3.0,
      end: 5.95,
      caption:
        'Multiplying linear KV growth across 16 concurrent sessions caps stock BF16 ERNIE-5.5 on four DGX Sparks at 40,960 tokens per session.',
    },
    {
      label: 'Strict 12.5% cap',
      start: 6.0,
      end: 9.0,
      caption:
        'All persistent buffers (Layer-0 BF16, separately retained attention sinks and uncompressed local window at 10.6875 MiB, RHT-Q4 KV with scales, 24 B/slot metadata and head stats, and the 49,168-byte raw-ID ring) fit in a 71.99 MiB nominal allocation under the 72.00 MiB (12.5%) cap.',
    },
  ],
  figcaption:
    "Figure 1. Linear O(L) KV growth across tokens and sessions versus Context Folding's strict per-session byte ledger (15% cap at 4K; 12.5% = 72.00 MiB cap at 16K, 71.99 MiB nominal allocation including Layer-0 BF16, 10.6875 MiB sinks + local window, RHT-Q4 KV, metadata, and raw-ID ring).",
  ariaLabel:
    'Linear KV memory growth across 16K tokens and 16 sessions versus Context Folding strict 12.5 percent per-session byte ledger with magnified schematic detail.',
};

const LEDGER_BLOCKS = [
  { id: 'l0', label: 'L0 BF16', frac: 0.14, tone: 'ink' },
  { id: 'win', label: 'Sinks + local window', frac: 0.24, tone: 'ink' },
  { id: 'q4', label: 'RHT-Q4 KV + scales', frac: 0.25, tone: 'accent' },
  { id: 'meta', label: '24B/slot meta + stats', frac: 0.21, tone: 'amber' },
  { id: 'ring', label: '3B/tok ring', frac: 0.16, tone: 'ring' },
] as const;

const SESSION_INDICES = Array.from({ length: 16 }, (_, i) => i);

function KvMemoryWallWide({ t }: { t: number }) {
  const b1 = easeInOutCubic(segProgress(t, 0.1, 2.5));
  const b2 = easeOutCubic(segProgress(t, 3.15, 5.4));
  const b2Wall = easeOutCubic(segProgress(t, 4.6, 5.65));
  const b3 = easeOutCubic(segProgress(t, 6.15, 8.1));
  const b3Split = easeOutCubic(segProgress(t, 7.1, 8.75));

  const trackX = 16;
  const trackW = 520;
  const fullFillW = trackW * b1;
  const tokensShown = Math.round(16384 * b1);
  const mibShown = (576.0 * b1).toFixed(1);

  const capW = trackW * 0.125; // 65px exact 12.5%
  const capFillW = capW * b3;

  // Magnified schematic inset directly below the 12.5% cap
  const insetX = 16;
  const insetW = 648;
  const insetY = 232;
  let detailOffset = 0;

  return (
    <svg
      viewBox="0 0 680 282"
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
      <text x={trackX + trackW + 12} y={42} className="csvg-num">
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
        const stagger = segProgress(t, 3.1 + idx * 0.06, 4.9 + idx * 0.04);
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
      <text x={trackX + 4 * 132 + 4} y={114} className="csvg-accent-num" opacity={b2Wall}>
        40K wall
      </text>
      <text x={trackX + 4 * 132 + 4} y={129} className="csvg-sub" opacity={b2Wall}>
        4x DGX Spark
      </text>
      <text x={trackX + 4 * 132 + 4} y={144} className="csvg-sub" opacity={b2Wall}>
        stock BF16
      </text>

      {/* Band 3: Strict 12.5% Scale Bar + Explicit Magnifier Rays to Schematic Breakdown */}
      <line x1={16} y1={158} x2={664} y2={158} className="csvg-hairline" />
      <text x={trackX} y={176} className="csvg-eyebrow">
        CONTEXT FOLDING · TRUE SCALE VS. FULL KV
      </text>
      <text x={664} y={176} textAnchor="end" className="csvg-accent-num" opacity={b3}>
        71.99 MiB allocated · 72.00 MiB cap (12.5%)
      </text>

      {/* True-to-scale 12.5% box on full 520px reference track */}
      <rect x={trackX} y={184} width={trackW} height={22} className="csvg-track-dashed" />
      <rect
        x={trackX}
        y={184}
        width={capFillW}
        height={22}
        fill="var(--paper-amber-wash)"
        stroke="var(--homepage-accent)"
        strokeWidth={1.5}
        opacity={b3}
      />
      <text
        x={trackX + capW / 2}
        y={199}
        textAnchor="middle"
        className="csvg-accent-num"
        opacity={b3}
      >
        12.5%
      </text>
      <text x={trackX + capW + 12} y={199} className="csvg-sub" opacity={b3}>
        8.00x smaller than BF16 Full KV above
      </text>

      {/* Explicit hairline magnifier rays fanning from 12.5% box bottom corners down to schematic inset */}
      <g opacity={b3Split}>
        <line
          x1={trackX}
          y1={206}
          x2={insetX}
          y2={insetY}
          stroke="var(--homepage-accent)"
          strokeOpacity={0.55}
          strokeWidth={1}
          strokeDasharray="3 2"
        />
        <line
          x1={trackX + capW}
          y1={206}
          x2={insetX + insetW}
          y2={insetY}
          stroke="var(--homepage-accent)"
          strokeOpacity={0.55}
          strokeWidth={1}
          strokeDasharray="3 2"
        />
        <rect
          x={trackX + capW + 40}
          y={211}
          width={472}
          height={15}
          fill="var(--homepage-background, #f6f4ee)"
        />
        <text x={trackX + capW + 48} y={222} className="csvg-mono-muted">
          ×8 schematic detail · persistent buffers inside the 12.5% cap (not to scale)
        </text>

        {LEDGER_BLOCKS.map((blk) => {
          const bw = Math.round(insetW * blk.frac);
          const x = insetX + detailOffset;
          detailOffset += bw;
          const fill =
            blk.tone === 'accent'
              ? 'var(--paper-amber-wash)'
              : blk.tone === 'amber'
                ? 'color-mix(in srgb, var(--paper-amber-ink) 14%, transparent)'
                : blk.tone === 'ring'
                  ? 'color-mix(in srgb, var(--homepage-accent) 14%, transparent)'
                  : 'color-mix(in srgb, var(--homepage-ink) 10%, transparent)';
          return (
            <g key={blk.id}>
              <rect
                x={x}
                y={insetY}
                width={bw - 2}
                height={24}
                fill={fill}
                stroke="var(--homepage-ink)"
                strokeOpacity={0.35}
                strokeWidth={1}
              />
              <text x={x + (bw - 2) / 2} y={insetY + 16} textAnchor="middle" className="csvg-label-xs">
                {blk.label}
              </text>
            </g>
          );
        })}

        <text x={insetX + insetW / 2} y={273} textAnchor="middle" className="csvg-sub">
          Sinks + local window = 10.6875 MiB · raw-ID ring = 49,168 B (~0.07%) · all counted in 72.00 MiB
        </text>
      </g>
    </svg>
  );
}

function KvMemoryWallNarrow({ t }: { t: number }) {
  const b1 = easeInOutCubic(segProgress(t, 0.1, 2.5));
  const b2 = easeOutCubic(segProgress(t, 3.15, 5.4));
  const b2Wall = easeOutCubic(segProgress(t, 4.6, 5.65));
  const b3 = easeOutCubic(segProgress(t, 6.15, 8.1));
  const b3Split = easeOutCubic(segProgress(t, 7.1, 8.75));

  const x0 = 12;
  const trackW = 318;
  const capW = Math.round(trackW * 0.125); // 40px
  const tokensShown = Math.round(16384 * b1);
  const mibShown = (576.0 * b1).toFixed(1);

  return (
    <svg
      viewBox="0 0 342 384"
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
        const cellW = 142;
        const x = x0 + col * 154;
        const y = 104 + row * 10;
        const stagger = segProgress(t, 3.1 + idx * 0.06, 4.9 + idx * 0.04);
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
        x1={x0 + 298}
        y1={100}
        x2={x0 + 298}
        y2={184}
        stroke="var(--homepage-accent)"
        strokeWidth={1.5}
        strokeDasharray="4 3"
        opacity={b2Wall}
      />
      <text x={x0} y={200} className="csvg-accent-sm" opacity={b2Wall}>
        Stock BF16 wall: 40,960 tok/session (4x DGX Spark)
      </text>

      {/* Band 3 */}
      <line x1={x0} y1={212} x2={330} y2={212} className="csvg-hairline" />
      <text x={x0} y={230} className="csvg-eyebrow">
        CONTEXT FOLDING · 71.99 / 72.00 MIB CAP
      </text>
      <rect x={x0} y={238} width={trackW} height={22} className="csvg-track-dashed" />
      <rect
        x={x0}
        y={238}
        width={capW * b3}
        height={22}
        fill="var(--paper-amber-wash)"
        stroke="var(--homepage-accent)"
        strokeWidth={1.5}
        opacity={b3}
      />
      <text x={x0 + capW + 10} y={253} className="csvg-accent-num" opacity={b3}>
        12.5% (8.00x smaller)
      </text>

      {/* Magnifier rays to 2x2 schematic grid */}
      <g opacity={b3Split}>
        <line
          x1={x0}
          y1={260}
          x2={x0}
          y2={284}
          stroke="var(--homepage-accent)"
          strokeOpacity={0.55}
          strokeDasharray="3 2"
        />
        <line
          x1={x0 + capW}
          y1={260}
          x2={330}
          y2={284}
          stroke="var(--homepage-accent)"
          strokeOpacity={0.55}
          strokeDasharray="3 2"
        />
        <text x={x0 + 48} y={276} className="csvg-sub">
          ×8 schematic detail (not to scale)
        </text>

        {LEDGER_BLOCKS.map((blk, i) => {
          const isLastFull = i === LEDGER_BLOCKS.length - 1;
          const col = isLastFull ? 0 : i % 2;
          const row = isLastFull ? 2 : Math.floor(i / 2);
          const x = x0 + col * 162;
          const y = 286 + row * 28;
          const w = isLastFull ? 318 : 156;
          return (
            <g key={blk.id}>
              <rect
                x={x}
                y={y}
                width={w}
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
              <text x={x + 6} y={y + 15} className="csvg-label-xs">
                {isLastFull
                  ? '3B/tok ring (49 KB) · sinks + window 10.6875 MiB'
                  : blk.label}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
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
