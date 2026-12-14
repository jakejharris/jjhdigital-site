'use client';

import ConceptFigure from './ConceptFigure';
import {
  easeInOutCubic,
  easeOutCubic,
  segProgress,
  type ConceptTimelineSpec,
} from './useConceptTimeline';

export const SPARK_CAPACITY_SPEC: ConceptTimelineSpec = {
  id: 'spark-capacity',
  figureNumber: 6,
  duration: 9.3,
  rest: 9.3,
  beats: [
    {
      label: 'Stock cap',
      start: 0.0,
      end: 3.05,
      caption:
        'Across 16 configured session slots on four DGX Sparks (TP=4), stock BF16 ERNIE-5.5 caps each session at 40,960 tokens.',
    },
    {
      label: 'Folded cap',
      start: 3.1,
      end: 6.15,
      caption:
        'CF-ERNIE-Unified raises each of the 16 session slots to 262,144 tokens (6.4x) with a 128K striped host recovery archive.',
    },
    {
      label: 'Faster decode',
      start: 6.2,
      end: 9.3,
      caption:
        'At four active requests (C=4), decode-window throughput rises +39.0% at 15K (4/4 needles), +19.9% at 32K (3/4 vs. 2/4), and +22.7% at 64K (1/4 vs. 1/4); separate short-suite aggregate passed 30/30.',
    },
  ],
  figcaption:
    'Figure 6. Separate CUDA MLA ERNIE-5.5 serving on four DGX Sparks (TP=4, build ea91082). 32K and 64K C=4 waves compare BF16 S=4/64K vs. CF S=16/262K (one wave per arm); 15K-32K E2E throughput trailed BF16 by 4-6%.',
  ariaLabel:
    'Four DGX Spark ERNIE-5.5 serving comparison showing 6.4x configured 16-session cap from 40,960 to 262,144 tokens and +20 to 39 percent faster 4-way decode-window throughput.',
};

const DECODE_WAVES = [
  {
    id: '15k',
    label: '15K · C=4',
    cf: 74.68,
    bf16: 53.72,
    delta: '+39.0%',
    note: '4/4 needles · S=16',
  },
  {
    id: '32k',
    label: '32K · C=4',
    cf: 57.51,
    bf16: 47.98,
    delta: '+19.9%',
    note: '3/4 vs 2/4 · BF16 S=4/64K',
  },
  {
    id: '64k',
    label: '64K · C=4',
    cf: 38.44,
    bf16: 31.34,
    delta: '+22.7%',
    note: '1/4 vs 1/4 · BF16 S=4/64K',
  },
] as const;

const MAX_TOK_S = 80;

function SparkCapacityWide({ t }: { t: number }) {
  const b1 = easeInOutCubic(segProgress(t, 0.1, 2.5));
  const b2 = easeInOutCubic(segProgress(t, 3.25, 5.75));
  const b3 = easeOutCubic(segProgress(t, 6.35, 8.9));

  const trackX = 166;
  const trackW = 490;
  const bf16W = trackW * (40960 / 262144);
  const archiveW = trackW * (131072 / 262144);

  return (
    <svg
      viewBox="0 0 680 284"
      width="100%"
      role="img"
      aria-label={SPARK_CAPACITY_SPEC.ariaLabel}
      className="concept-svg"
    >
      <defs>
        <pattern
          id="cf-spark-hatch-wide"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="6"
            stroke="var(--homepage-accent)"
            strokeOpacity="0.48"
            strokeWidth="1.5"
          />
        </pattern>
      </defs>

      {/* Top Panel: S=16 Session Cap */}
      <text x={16} y={20} className="csvg-eyebrow">
        S = 16 CONCURRENT SESSIONS · 4x DGX SPARK · TP = 4
      </text>
      <text x={656} y={20} textAnchor="end" className="csvg-mono-muted">
        ERNIE-5.5-Flash-Preview · ea91082
      </text>

      <text x={16} y={48} className="csvg-label-sm">
        Stock BF16
      </text>
      <rect x={trackX} y={34} width={trackW} height={20} className="csvg-track" />
      <rect x={trackX} y={34} width={bf16W * b1} height={20} className="csvg-bar-ink" />
      <line
        x1={trackX + bf16W}
        y1={30}
        x2={trackX + bf16W}
        y2={94}
        stroke="var(--homepage-ink)"
        strokeOpacity={0.5 * b1}
        strokeDasharray="3 2"
      />
      <text x={trackX + bf16W + 10} y={48} className="csvg-mono-muted" opacity={b1}>
        40,960 tok/session (cap)
      </text>

      <text x={16} y={80} className="csvg-accent-num">
        CF-ERNIE-Unified
      </text>
      <rect x={trackX} y={66} width={trackW} height={22} className="csvg-track" />
      <rect
        x={trackX}
        y={66}
        width={trackW * b2}
        height={22}
        fill="var(--paper-amber-wash)"
        stroke="var(--homepage-accent)"
        strokeWidth={1.5}
        opacity={b2}
      />
      <rect
        x={trackX}
        y={66}
        width={Math.min(trackW * b2, archiveW)}
        height={22}
        fill="url(#cf-spark-hatch-wide)"
        opacity={b2}
      />
      <text x={trackX + 8} y={81} className="csvg-label-xs" opacity={b2}>
        128K host recovery archive (2 GiB/Spark)
      </text>
      <text x={trackX + trackW - 8} y={81} textAnchor="end" className="csvg-accent-num" opacity={b2}>
        262,144 tok (6.4x)
      </text>

      {/* Bottom Panel: C=4 Decode-Window Throughput */}
      <line x1={16} y1={108} x2={664} y2={108} className="csvg-hairline" />
      <g opacity={0.2 + 0.8 * b3}>
        <text x={16} y={128} className="csvg-eyebrow">
          C = 4 DECODE-WINDOW THROUGHPUT (TOK/S)
        </text>
        <text x={656} y={128} textAnchor="end" className="csvg-sub">
          Separate short-suite aggregate: 30/30 (100%)
        </text>

        {DECODE_WAVES.map((wave, idx) => {
          const y = 144 + idx * 44;
          const barMaxW = 304;
          const cfW = barMaxW * (wave.cf / MAX_TOK_S) * b3;
          const bfW = barMaxW * (wave.bf16 / MAX_TOK_S) * b3;
          return (
            <g key={wave.id}>
              <text x={16} y={y + 12} className="csvg-label-sm">
                {wave.label}
              </text>
              <text x={16} y={y + 27} className="csvg-sub">
                {wave.note}
              </text>

              <rect x={166} y={y} width={barMaxW} height={12} className="csvg-track" />
              <rect x={166} y={y} width={cfW} height={12} fill="var(--homepage-accent)" />
              <text x={480} y={y + 10} className="csvg-accent-num">
                {wave.cf.toFixed(2)} tok/s ({wave.delta})
              </text>

              <rect x={166} y={y + 16} width={barMaxW} height={10} className="csvg-track" />
              <rect
                x={166}
                y={y + 16}
                width={bfW}
                height={10}
                fill="var(--homepage-ink)"
                fillOpacity={0.35}
              />
              <text x={480} y={y + 25} className="csvg-mono-muted">
                BF16: {wave.bf16.toFixed(2)} tok/s
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function SparkCapacityNarrow({ t }: { t: number }) {
  const b1 = easeInOutCubic(segProgress(t, 0.1, 2.5));
  const b2 = easeInOutCubic(segProgress(t, 3.25, 5.75));
  const b3 = easeOutCubic(segProgress(t, 6.35, 8.9));

  const x0 = 12;
  const trackW = 318;
  const bf16W = trackW * (40960 / 262144);
  const archiveW = trackW * 0.5;

  return (
    <svg
      viewBox="0 0 342 436"
      width="100%"
      role="img"
      aria-label={SPARK_CAPACITY_SPEC.ariaLabel}
      className="concept-svg"
    >
      <defs>
        <pattern
          id="cf-spark-hatch-narrow"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="6"
            stroke="var(--homepage-accent)"
            strokeOpacity="0.48"
            strokeWidth="1.5"
          />
        </pattern>
      </defs>

      <text x={x0} y={18} className="csvg-eyebrow">
        S = 16 SESSIONS · 4x DGX SPARK (TP=4)
      </text>

      <text x={x0} y={40} className="csvg-label-sm">
        Stock BF16 · 40,960 tok/session
      </text>
      <rect x={x0} y={48} width={trackW} height={18} className="csvg-track" />
      <rect x={x0} y={48} width={bf16W * b1} height={18} className="csvg-bar-ink" />

      <text x={x0} y={88} className="csvg-accent-num" opacity={0.3 + 0.7 * b2}>
        CF-ERNIE-Unified · 262,144 tok (6.4x)
      </text>
      <rect x={x0} y={96} width={trackW} height={22} className="csvg-track" />
      <rect
        x={x0}
        y={96}
        width={trackW * b2}
        height={22}
        fill="var(--paper-amber-wash)"
        stroke="var(--homepage-accent)"
        strokeWidth={1.5}
        opacity={b2}
      />
      <rect
        x={x0}
        y={96}
        width={Math.min(trackW * b2, archiveW)}
        height={22}
        fill="url(#cf-spark-hatch-narrow)"
        opacity={b2}
      />
      <text x={x0} y={134} className="csvg-sub" opacity={b2}>
        Hatched: 128K host recovery archive (2 GiB/Spark)
      </text>

      <line x1={x0} y1={148} x2={330} y2={148} className="csvg-hairline" />
      <g opacity={0.2 + 0.8 * b3}>
        <text x={x0} y={168} className="csvg-eyebrow">
          C = 4 DECODE-WINDOW THROUGHPUT
        </text>
        <text x={x0} y={186} className="csvg-sub">
          Separate short-suite aggregate: 30/30 (100%)
        </text>

        {DECODE_WAVES.map((wave, idx) => {
          const y = 206 + idx * 72;
          const barW = 216;
          return (
            <g key={wave.id}>
              <text x={x0} y={y} className="csvg-label-sm">
                {wave.label} · {wave.note}
              </text>
              <text x={330} y={y} textAnchor="end" className="csvg-accent-num">
                {wave.delta}
              </text>

              <rect x={x0} y={y + 8} width={barW} height={12} className="csvg-track" />
              <rect
                x={x0}
                y={y + 8}
                width={barW * (wave.cf / MAX_TOK_S) * b3}
                height={12}
                fill="var(--homepage-accent)"
              />
              <text x={x0 + barW + 8} y={y + 18} className="csvg-accent-num">
                CF {wave.cf.toFixed(2)}
              </text>

              <rect x={x0} y={y + 26} width={barW} height={11} className="csvg-track" />
              <rect
                x={x0}
                y={y + 26}
                width={barW * (wave.bf16 / MAX_TOK_S) * b3}
                height={11}
                fill="var(--homepage-ink)"
                fillOpacity={0.34}
              />
              <text x={x0 + barW + 8} y={y + 36} className="csvg-mono-muted">
                BF {wave.bf16.toFixed(2)}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export default function SparkCapacityAnim() {
  return (
    <ConceptFigure spec={SPARK_CAPACITY_SPEC}>
      {({ t, mode }) =>
        mode === 'wide' ? <SparkCapacityWide t={t} /> : <SparkCapacityNarrow t={t} />
      }
    </ConceptFigure>
  );
}
