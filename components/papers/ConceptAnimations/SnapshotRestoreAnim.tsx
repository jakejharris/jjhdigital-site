'use client';

import ConceptFigure from './ConceptFigure';
import {
  easeInOutCubic,
  easeOutCubic,
  lerp,
  segProgress,
  type ConceptTimelineSpec,
} from './useConceptTimeline';

export const SNAPSHOT_RESTORE_SPEC: ConceptTimelineSpec = {
  id: 'snapshot-restore',
  figureNumber: 5,
  duration: 8.7,
  rest: 8.7,
  beats: [
    {
      label: 'Fold once',
      start: 0.0,
      end: 2.85,
      caption:
        'A shared 4K document prefix folds once into a 21.581 MiB checkpoint of exemplar KV tensors, integer counts, and frozen beta.',
    },
    {
      label: 'Fast restore',
      start: 2.9,
      end: 5.75,
      caption:
        'Restoring the checkpoint takes 18 to 26 ms, cutting amortized 8-question time to first token from 9.22 s to 4.65 s (1.98x) for CF-Count-Realloc.',
    },
    {
      label: 'Bit-exact parity',
      start: 5.8,
      end: 8.7,
      caption:
        'Restored checkpoints reproduced direct folded logits and generated tokens bit for bit across all 32 verification checks.',
    },
  ],
  figcaption:
    'Figure 5. Millisecond prefix snapshot reuse on Qwen2.5-3B at 4K in the Python reference harness (21.581 MiB retained; 43.163 MiB with rollback; Full KV TTFT 1.60 s; 1-question reuse slower for Realloc, 12.94 s vs. 13.09 s for CF-Phase).',
  ariaLabel:
    'Prefix snapshot workflow folding a 144.0 MiB 4K prefix into a 21.581 MiB checkpoint, restoring in 18 to 26 ms across 8 questions, and verifying 32 of 32 bit-exact parity checks.',
};

const QUESTIONS = ['Q1', 'Q2', '...', 'Q8'] as const;

function SnapshotRestoreWide({ t }: { t: number }) {
  const b1 = easeInOutCubic(segProgress(t, 0.1, 2.4));
  const b2 = easeOutCubic(segProgress(t, 3.0, 5.4));
  const b3 = easeOutCubic(segProgress(t, 5.95, 8.2));

  return (
    <svg
      viewBox="0 0 680 248"
      width="100%"
      role="img"
      aria-label={SNAPSHOT_RESTORE_SPEC.ariaLabel}
      className="concept-svg"
    >
      {/* Beat 1: Left 4K Prefix -> Center Snapshot */}
      <rect x={16} y={16} width={174} height={82} className="csvg-slot" />
      <text x={26} y={36} className="csvg-eyebrow">
        4K PREFIX (BF16)
      </text>
      <text x={26} y={58} className="csvg-num">
        144.0 MiB
      </text>
      <text x={26} y={78} className="csvg-sub">
        Qwen2.5-3B · RTX 3060
      </text>

      <line
        x1={194}
        y1={57}
        x2={lerp(194, 246, b1)}
        y2={57}
        stroke="var(--homepage-accent)"
        strokeWidth={1.5}
      />
      <polygon points="246,53 254,57 246,61" fill="var(--homepage-accent)" opacity={b1} />
      <text x={222} y={46} textAnchor="middle" className="csvg-sub" opacity={b1}>
        fold once
      </text>

      <g opacity={0.25 + 0.75 * b1}>
        <rect
          x={256}
          y={16}
          width={194}
          height={82}
          fill="var(--paper-amber-wash)"
          stroke="var(--homepage-accent)"
          strokeWidth={1.5}
        />
        <text x={266} y={36} className="csvg-accent-eyebrow">
          SAVED SNAPSHOT
        </text>
        <text x={266} y={58} className="csvg-accent-num">
          21.581 MiB
        </text>
        <text x={266} y={76} className="csvg-sub">
          exemplars + <tspan fontStyle="italic">m</tspan>
          <tspan dy="2" fontSize="8">
            j
          </tspan>
          <tspan dy="-2"> + </tspan>
          <tspan fontStyle="italic">β</tspan>
          <tspan dy="2" fontSize="8">
            h
          </tspan>
        </text>
        <text x={266} y={91} className="csvg-sub">
          (43.163 MiB w/ rollback)
        </text>
      </g>

      {/* Beat 2: 4 Question Rays */}
      <g opacity={b2}>
        {QUESTIONS.map((q, idx) => {
          const y = 24 + idx * 20;
          return (
            <g key={q}>
              <path
                d={`M 452 57 C 488 57, 496 ${y}, 534 ${y}`}
                fill="none"
                stroke="var(--homepage-ink)"
                strokeOpacity={0.55}
                strokeWidth={1.25}
              />
              <rect x={538} y={y - 9} width={126} height={18} className="csvg-slot" />
              <text x={546} y={y + 4} className="csvg-label-xs">
                {q}
              </text>
              <text x={656} y={y + 4} textAnchor="end" className="csvg-accent-sm">
                18-26 ms
              </text>
            </g>
          );
        })}
      </g>

      {/* Amortized 8-Question TTFT Bars */}
      <line x1={16} y1={114} x2={664} y2={114} className="csvg-hairline" />
      <g opacity={0.2 + 0.8 * b2}>
        <text x={16} y={132} className="csvg-eyebrow">
          AMORTIZED 8-QUESTION TTFT (CF-COUNT-REALLOC · 1.98X; CF-PHASE 13.37 → 5.44 S, 2.46X)
        </text>

        <text x={16} y={154} className="csvg-label-sm">
          Fresh compressed
        </text>
        <rect x={144} y={143} width={360} height={14} className="csvg-track" />
        <rect x={144} y={143} width={360 * b2} height={14} className="csvg-bar-ink" />
        <text x={514} y={155} className="csvg-num">
          9.22 s
        </text>

        <text x={16} y={176} className="csvg-label-sm">
          Snapshot reuse
        </text>
        <rect x={144} y={165} width={360} height={14} className="csvg-track" />
        <rect
          x={144}
          y={165}
          width={360 * (4.65 / 9.22) * b2}
          height={14}
          fill="var(--homepage-accent)"
        />
        <text x={514} y={177} className="csvg-accent-num">
          4.65 s (1.98x)
        </text>
      </g>

      {/* Beat 3: Bit-Exact Parity Register */}
      <line x1={16} y1={196} x2={664} y2={196} className="csvg-hairline" />
      <g opacity={0.18 + 0.82 * b3}>
        <rect x={16} y={208} width={18} height={18} fill="var(--homepage-accent)" />
        <path
          d="M 20 217 L 24 221 L 30 213"
          fill="none"
          stroke="var(--homepage-background)"
          strokeWidth={2}
        />
        <text x={44} y={221} className="csvg-accent-num">
          32/32 bit-exact logits &amp; tokens
        </text>
        <text x={44} y={238} className="csvg-sub">
          Direct folded digest == Restored snapshot digest
        </text>
        <text x={664} y={221} textAnchor="end" className="csvg-mono-muted">
          Full KV TTFT ref: 1.60 s
        </text>
        <text x={664} y={238} textAnchor="end" className="csvg-sub">
          1-Q reuse: Realloc slower; CF-Phase 12.94 vs. 13.09 s
        </text>
      </g>
    </svg>
  );
}

function SnapshotRestoreNarrow({ t }: { t: number }) {
  const b1 = easeInOutCubic(segProgress(t, 0.1, 2.4));
  const b2 = easeOutCubic(segProgress(t, 3.0, 5.4));
  const b3 = easeOutCubic(segProgress(t, 5.95, 8.2));

  return (
    <svg
      viewBox="0 0 342 396"
      width="100%"
      role="img"
      aria-label={SNAPSHOT_RESTORE_SPEC.ariaLabel}
      className="concept-svg"
    >
      <rect x={12} y={12} width={144} height={66} className="csvg-slot" />
      <text x={20} y={30} className="csvg-eyebrow">
        4K PREFIX
      </text>
      <text x={20} y={50} className="csvg-num">
        144.0 MiB
      </text>
      <text x={20} y={68} className="csvg-sub">
        BF16 Full KV
      </text>

      <line
        x1={158}
        y1={45}
        x2={lerp(158, 176, b1)}
        y2={45}
        stroke="var(--homepage-accent)"
        strokeWidth={1.5}
      />

      <g opacity={0.25 + 0.75 * b1}>
        <rect
          x={180}
          y={12}
          width={150}
          height={66}
          fill="var(--paper-amber-wash)"
          stroke="var(--homepage-accent)"
          strokeWidth={1.5}
        />
        <text x={188} y={30} className="csvg-accent-eyebrow">
          SNAPSHOT
        </text>
        <text x={188} y={50} className="csvg-accent-num">
          21.581 MiB
        </text>
        <text x={188} y={68} className="csvg-sub">
          exemplars + <tspan fontStyle="italic">m</tspan>
          <tspan dy="2" fontSize="8">
            j
          </tspan>
          <tspan dy="-2"> + β</tspan>
        </text>
      </g>

      <g opacity={0.2 + 0.8 * b2}>
        <line x1={12} y1={94} x2={330} y2={94} className="csvg-hairline" />
        <text x={12} y={114} className="csvg-eyebrow">
          FAN-OUT ACROSS 8 QUESTIONS (18-26 MS)
        </text>
        {QUESTIONS.map((q, idx) => {
          const x = 12 + idx * 80;
          return (
            <g key={q}>
              <rect x={x} y={124} width={74} height={28} className="csvg-slot" />
              <text x={x + 37} y={142} textAnchor="middle" className="csvg-label-sm">
                {q}
              </text>
            </g>
          );
        })}

        <text x={12} y={178} className="csvg-eyebrow">
          AMORTIZED 8-QUESTION TTFT
        </text>

        <text x={12} y={198} className="csvg-label-sm">
          Fresh compressed · 9.22 s
        </text>
        <rect x={12} y={206} width={318} height={14} className="csvg-track" />
        <rect x={12} y={206} width={318 * b2} height={14} className="csvg-bar-ink" />

        <text x={12} y={240} className="csvg-accent-num">
          Snapshot reuse · 4.65 s (1.98x)
        </text>
        <rect x={12} y={248} width={318} height={14} className="csvg-track" />
        <rect
          x={12}
          y={248}
          width={318 * (4.65 / 9.22) * b2}
          height={14}
          fill="var(--homepage-accent)"
        />
        <text x={12} y={280} className="csvg-sub">
          CF-Phase: 13.37 s → 5.44 s (2.46x)
        </text>
      </g>

      <line x1={12} y1={298} x2={330} y2={298} className="csvg-hairline" />
      <g opacity={0.18 + 0.82 * b3}>
        <rect x={12} y={312} width={18} height={18} fill="var(--homepage-accent)" />
        <path
          d="M 16 321 L 20 325 L 26 317"
          fill="none"
          stroke="var(--homepage-background)"
          strokeWidth={2}
        />
        <text x={38} y={326} className="csvg-accent-num">
          32/32 bit-exact parity
        </text>
        <text x={12} y={350} className="csvg-sub">
          Full KV ref: 1.60 s · 1-Q Realloc slower
        </text>
        <text x={12} y={372} className="csvg-sub">
          1-Q CF-Phase: 12.94 s reuse vs. 13.09 s fresh
        </text>
      </g>
    </svg>
  );
}

export default function SnapshotRestoreAnim() {
  return (
    <ConceptFigure spec={SNAPSHOT_RESTORE_SPEC}>
      {({ t, mode }) =>
        mode === 'wide' ? <SnapshotRestoreWide t={t} /> : <SnapshotRestoreNarrow t={t} />
      }
    </ConceptFigure>
  );
}
