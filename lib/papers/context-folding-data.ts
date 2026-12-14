import rawData from './context-folding-pareto.json';
import { PAPER_PDF_URL } from './context-folding-v09';

export { PAPER_PDF_URL };

export type ParetoAxis = {
  label: string;
  unit: string;
  min: number;
  max: number;
  higherIsBetter: boolean;
};

export type ParetoGroup = 'ours' | 'oracle' | 'ol' | 'ablation' | 'baseline';

export type ParetoPoint = {
  id: string;
  name: string;
  group: ParetoGroup;
  color: string;
  comp: number;
  retr: number;
  agg: number;
  memMib: number;
  macro: number | null;
  ppl: number;
  qaExactContainment?: number;
  hero: boolean;
  note: string;
};

export type ParetoDataset = {
  label: string;
  status: string;
  length?: number;
  sampleCount?: number;
  splitDigest: string;
  fullKvMib: number;
  points: ParetoPoint[];
};

export type ParetoData = {
  title: string;
  subtitle: string;
  axes: {
    x: ParetoAxis;
    y: ParetoAxis;
    z: ParetoAxis;
  };
  datasets: Record<string, ParetoDataset>;
};

export const contextFoldingParetoData = rawData as ParetoData;

export type MethodReference = {
  label: string;
  href: string;
  kind: 'paper' | 'model';
};

export type MethodGuide = {
  explainer: string;
  references: readonly MethodReference[];
  forthcomingNote?: string;
};

export const MODEL_LINKS = {
  smollm2_1_7b: {
    name: 'SmolLM2-1.7B-Instruct',
    architecture: 'Full MHA',
    label: 'SmolLM2-1.7B-Instruct on Hugging Face',
    href: 'https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct',
    kind: 'model' as const,
  },
  qwen2_5_3b: {
    name: 'Qwen2.5-3B-Instruct',
    architecture: 'GQA 8:1',
    label: 'Qwen2.5-3B-Instruct on Hugging Face',
    href: 'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct',
    kind: 'model' as const,
  },
  qwen2_5_7b: {
    name: 'Qwen2.5-7B-Instruct',
    architecture: 'GQA 7:1',
    label: 'Qwen2.5-7B-Instruct on Hugging Face',
    href: 'https://huggingface.co/Qwen/Qwen2.5-7B-Instruct',
    kind: 'model' as const,
  },
} as const;

export const METHOD_GUIDES: Record<string, MethodGuide> = {
  cf_count_realloc: {
    explainer:
      'Each group keeps a real token and an integer count. One scalar per KV head calibrates the count before any question arrives. On Qwen2.5-3B this cuts metadata from 44 to 24 B/slot, making room for about 7% more standard-layer slots. H4 kept this model as the default (KEEP_COUNT_REALLOC).',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper PDF · forthcoming',
  },
  cf_phase: {
    explainer:
      'Four-band rotary phase extension of Context Folding: uses 44 B/slot of metadata on Qwen2.5-3B and quenched Fenton-Wilkinson + Bessel readout calibration. Reaches 72.8% M4C at 16K (+4.06 pp vs CF-Count-Realloc, p_raw=0.0576) but is rejected by the prespecified gate at 2.02x summed wall_sec latency.',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper PDF · forthcoming',
  },
  cf_witness: {
    explainer:
      'Zero-byte Layer-0 survivor certificate built on CF-Count-Realloc: guards against reciprocal Layer-0 deletion errors during folding without adding per-slot bytes. Reaches 70.4% M4C and 84.6% aggregation at 16K (8x cap).',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper PDF · forthcoming',
  },
  cf_witness_val: {
    explainer:
      'Layer-0 1-bit sign-packed value residual bank (18 B/head, funded by trimming Layer-0 slots inside the same cap) built on CF-Witness. Leads the 16K RULER-6 suite at 0.531 (83.1% of Full KV, +4.09 pp vs H2O-Q4+Replay, p=0.020) while scoring 69.1% on 16K Core M4C.',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper PDF · forthcoming',
  },
  cf_count_fixed: {
    explainer:
      'Fixed-layout ablation keeping the 44 B/slot buffer allocation of CF-Phase while using count-only readout (70.0% M4C at 16K). Isolates the readout simplification from slot reallocation.',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper PDF · forthcoming',
  },
  cf_count_realloc_noreplay: {
    explainer:
      'Confirmatory no-replay ablation of CF-Count-Realloc (H5): disables the raw-ID replay log and rebudgets its bytes into extra folded slots. Beats H2O-Q4 (no replay) by +17.86 pp M4C at 16K (0.547 vs 0.368, p_holm=0.00006), isolating representation quality.',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper PDF · forthcoming',
  },
  h2o_q4_replay: {
    explainer:
      'Matched-budget confirmatory comparator pairing 4-bit RHT-Q4 storage and age-normalized H2O eviction with the exact same transactional raw-ID replay allowance as Context Folding under the same per-session cap.',
    references: [
      {
        label: 'H2O (Zhang et al., 2023)',
        href: 'https://arxiv.org/abs/2306.14048',
        kind: 'paper',
      },
    ],
  },
  h2o_q4_noreplay: {
    explainer:
      'Matched-budget no-replay comparator pairing 4-bit RHT-Q4 storage with age-normalized H2O eviction (H5 comparator at 16K, 8x cap): scores 36.8% M4C without replay, 17.86 pp behind no-replay CF-Count-Realloc.',
    references: [
      {
        label: 'H2O (Zhang et al., 2023)',
        href: 'https://arxiv.org/abs/2306.14048',
        kind: 'paper',
      },
    ],
  },
  hybrid_novel: {
    explainer:
      'Earlier scaling-archive baseline (CFv1): pairs surprisal-guided atomic span preservation (Pillar 1) with a folded recurrent state (Pillar 2) under a configured per-session KV cap.',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper PDF · forthcoming',
  },
  cf2_c2c_calibrated: {
    explainer:
      'Development-split calibrated variant: 4-bit Hadamard KV mass store paired with document-only quenched Fenton-Wilkinson + 4-band Bessel readout. Reached 78.0% 4K macro (7.19x, 11.81 PPL) and 62.4% 16K macro (12.65 PPL; differs from CFv2 Unified 64.9% and trails H2O-Q4 12.44 PPL) with zero learned parameters.',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper PDF · forthcoming',
  },
  cf2_c2b_unified: {
    explainer:
      'Development-split unified variant: zero-parameter RHT-Q4 mass store with spectral-RoPE Ward merging and pinned atoms-win replay. Recorded 64.9% 16K macro (8.19x, 79.2% retrieval, 76.1% aggregation, 12.71 PPL), differing from CFv2 Calibrated (62.4% macro, 12.65 PPL).',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper PDF · forthcoming',
  },
  kvmerger_cosine: {
    explainer:
      'Development-split baseline: merges adjacent keys by cosine similarity with Gaussian weights. Under query-blind byte matching, post-RoPE phase cancellation drops it to 21.2% macro at 4K and 18.3% at 16K.',
    references: [
      {
        label: 'KVMerger paper (arXiv:2407.08454)',
        href: 'https://arxiv.org/abs/2407.08454',
        kind: 'paper',
      },
    ],
  },
  h2o_q4: {
    explainer:
      'Development-split control pairing 4-bit RHT-Q4 storage with age-normalized H2O eviction (zero folding, zero replay): 44.1% 4K macro (11.68 PPL) and 40.4% 16K macro (0.403 from unrounded task means) with 12.44 16K PPL.',
    references: [
      {
        label: 'H2O paper (arXiv:2306.14048)',
        href: 'https://arxiv.org/abs/2306.14048',
        kind: 'paper',
      },
    ],
  },
  kivi_2bit: {
    explainer:
      'Development-split baseline: strict-byte reimplementation of KIVI 2-bit asymmetric quantization (per-channel keys, per-token values, group size 128), reaching 22.9% macro at 4K (19.28 PPL) and 19.9% at 16K (25.04 PPL).',
    references: [
      {
        label: 'KIVI paper (arXiv:2402.02750)',
        href: 'https://arxiv.org/abs/2402.02750',
        kind: 'paper',
      },
    ],
  },
  d2o_merge: {
    explainer:
      'Development-split baseline: strict-byte reimplementation of Dynamic Discriminative Operations (D2O), merging evicted KV entries via exponential-cosine weights (21.9% macro at 4K, 21.2% at 16K).',
    references: [
      {
        label: 'D2O paper (arXiv:2406.13035)',
        href: 'https://arxiv.org/abs/2406.13035',
        kind: 'paper',
      },
    ],
  },
  full_kv: {
    explainer:
      'Uncompressed BF16 Full KV reference storing every past Key and Value tensor in memory. Sets the uncompressed accuracy reference with linear O(L) KV growth across context length.',
    references: [
      {
        label: MODEL_LINKS.smollm2_1_7b.label,
        href: MODEL_LINKS.smollm2_1_7b.href,
        kind: 'model',
      },
      {
        label: MODEL_LINKS.qwen2_5_3b.label,
        href: MODEL_LINKS.qwen2_5_3b.href,
        kind: 'model',
      },
      {
        label: MODEL_LINKS.qwen2_5_7b.label,
        href: MODEL_LINKS.qwen2_5_7b.href,
        kind: 'model',
      },
    ],
  },
  quest_query_aware: {
    explainer:
      'Quest keeps the full KV cache in memory alongside per-page min and max metadata (about 106% RAM). At decode time it uses the current query to attend selectively to relevant pages, saving compute rather than live memory.',
    references: [
      {
        label: 'Quest paper (arXiv:2406.10774)',
        href: 'https://arxiv.org/abs/2406.10774',
        kind: 'paper',
      },
    ],
  },
  h2o_age_norm: {
    explainer:
      'Heavy-Hitter Oracle evicts tokens with low cumulative attention scores to stay inside a fixed cache budget. It preserves language modeling perplexity well, yet discards rare entities before a query arrives.',
    references: [
      {
        label: 'H2O paper (arXiv:2306.14048)',
        href: 'https://arxiv.org/abs/2306.14048',
        kind: 'paper',
      },
    ],
  },
  snapkv_maxpool5: {
    explainer:
      'SnapKV pools attention from a trailing observation window to pick which KV positions to retain. It performs well when the question is already visible, but breaks when a document must be compressed before the question arrives.',
    references: [
      {
        label: 'SnapKV paper (arXiv:2404.14469)',
        href: 'https://arxiv.org/abs/2404.14469',
        kind: 'paper',
      },
    ],
  },
  streaming_rerotated: {
    explainer:
      'StreamingLLM retains only the first few attention-sink tokens plus a sliding window of recent tokens. That allows infinite generation at constant RAM while forgetting older document details.',
    references: [
      {
        label: 'StreamingLLM paper (arXiv:2309.17453)',
        href: 'https://arxiv.org/abs/2309.17453',
        kind: 'paper',
      },
    ],
  },
  hybrid_delta: {
    explainer:
      'Linear Delta-Rule memory updates a fixed matrix state through key-value outer products. The state is compact and fast, yet interferes with verbatim recall and hurts language modeling perplexity under heavy compression.',
    references: [
      {
        label: 'DeltaNet paper (arXiv:2406.06484)',
        href: 'https://arxiv.org/abs/2406.06484',
        kind: 'paper',
      },
    ],
  },
  sparse_only: {
    explainer:
      'This ablation keeps only Context Folding Pillar 1 (1D-DP surprisal-selected multi-token spans) without the folded state. It proves atomic spans rescue exact retrieval while removing Pillar 2 causes distributed aggregation to collapse.',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper PDF · forthcoming',
  },
  fixed_grid_ablation: {
    explainer:
      'This ablation keeps periodic fixed-width spans on a uniform grid instead of surprisal-guided selection. It tests whether intelligent boundary placement improves recall over uniform sampling.',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper PDF · forthcoming',
  },
  token_topk_surprise: {
    explainer:
      'This ablation uses the same surprisal scorer as Pillar 1, but keeps isolated single tokens instead of contiguous spans. It shows how shredding multi-token entities hurts verbatim recall.',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper PDF · forthcoming',
  },
};

const DATASET_MODEL_MAP: Record<string, keyof typeof MODEL_LINKS> = {
  qwen2_5_3b_16k_confirm: 'qwen2_5_3b',
  qwen2_5_3b_4k_confirm: 'qwen2_5_3b',
  smollm2_1_7b_4k_confirm: 'smollm2_1_7b',
  qwen2_5_3b: 'qwen2_5_3b',
  qwen2_5_3b_16k: 'qwen2_5_3b',
  qwen2_5_7b: 'qwen2_5_7b',
  qwen2_5_7b_8k: 'qwen2_5_7b',
  qwen2_5_7b_16k: 'qwen2_5_7b',
  smollm2_1_7b: 'smollm2_1_7b',
  smollm2_1_7b_8k: 'smollm2_1_7b',
};

export function getMethodGuide(methodId: string, datasetKey?: string): MethodGuide | null {
  const base = METHOD_GUIDES[methodId];
  if (!base) return null;

  const modelKey = datasetKey ? DATASET_MODEL_MAP[datasetKey] : undefined;
  if (methodId === 'full_kv' && modelKey) {
    const modelRef = MODEL_LINKS[modelKey];
    return {
      explainer: base.explainer,
      references: [{ label: modelRef.label, href: modelRef.href, kind: modelRef.kind }],
    };
  }

  return base;
}

export type ConceptGuideTopic = {
  id: string;
  title: string;
  summary: string;
  facts: readonly string[];
};

export const CONCEPT_GUIDE_TOPICS: readonly ConceptGuideTopic[] = [
  {
    id: 'all-buffer-byte-ledger',
    title: 'Memory accounting',
    summary:
      'One per-session byte cap covers KV, scales, metadata, statistics and the replay log. At 4K the cap is 15% of BF16 Full KV. At 16K it is 12.5%.',
    facts: [
      'The four memory tiers overlap. We report retained state, active state plus an optional rollback snapshot, compaction scratch and simultaneous peak VRAM separately. Process overhead sits outside the session cap.',
      'On Qwen2.5-3B at 4K, CF-Count-Realloc retained 21.581 MiB in the snapshot study. Active state plus rollback took 43.163 MiB. Peak VRAM at batch size one stayed close to Full KV because weights dominated.',
      'Layer 0 stays in BF16 and later leaders use Q4 after the TurboQuant Layer-0 vs later-layers 6.4x logit MAE sensitivity audit.',
    ],
  },
  {
    id: 'count-realloc-core-ruler',
    title: 'Count calibration',
    summary:
      'Each group of n tokens gets an attention bias of log(1 + (n - 1) exp(beta)). We fit beta on the document and freeze it before any question. At n = 1 the bias is always zero.',
    facts: [
      'On the same four-document trace, relative output L2 fell from 0.2840 with log(n) to 0.2360 with calibration and 0.2299 with CF-Phase. This gives the scalar 88.8% of the improvement even though mean log-mass error rose.',
      'On Qwen2.5-3B at 16K, CF-Phase took 2.02x the summed wall time of CF-Count-Realloc across 256 matched pairs. It missed both the 2.0x time limit and the Holm threshold in H4.',
    ],
  },
  {
    id: 'transactional-replay',
    title: 'Replay checks',
    summary:
      'Covering L tokens costs 3L + 16 bytes. A fixed-size ring bounds the log by dropping older coverage. When a query matches a span, the planner checks each head before updating live KV.',
    facts: [
      'For M occupied slots, P pins and U protected split sources, the number of slots K to replace must satisfy K <= M - P - U and K <= M - 1. At least one slot must survive.',
      'After every swap, the integer counts sum to the original token count and each occupied slot represents at least one token. Donor ancestry and attention mass remain approximate.',
    ],
  },
  {
    id: 'confirmatory-production',
    title: 'Snapshots and serving',
    summary:
      'The snapshot study reused two 4K documents on an RTX 3060 in the Python reference harness. The four-Spark ERNIE study measured a separate CUDA implementation with a host recovery archive.',
    facts: [
      'At eight questions, amortized time to first token fell from 9.22 to 4.65 s for CF-Count-Realloc and from 13.37 to 5.44 s for CF-Phase. Full KV was faster at 1.60 s. For one question, snapshotting slowed CF-Count-Realloc.',
      'On four DGX Sparks, CF-ERNIE-Unified passed 30/30 (100%) short-suite checks. S counts configured sessions and C counts active requests. Decode-window throughput measures generation across streams. End-to-end throughput includes prefill.',
    ],
  },
];

export const GROUP_LABELS: Record<ParetoGroup, string> = {
  ours: 'Context Folding · Capped',
  oracle: 'Full KV · O(L)',
  ol: 'O(L) Storage',
  ablation: 'Ablation · Capped',
  baseline: 'Baseline · Capped',
};

export const SHORT_POINT_NAMES: Record<string, string> = {
  cf_count_realloc: 'CF-Count-Realloc',
  cf_phase: 'CF-Phase',
  cf_witness: 'CF-Witness',
  cf_witness_val: 'CF-Witness+Val',
  cf_count_fixed: 'CF-Count (44 B)',
  cf_count_realloc_noreplay: 'CF (no replay)',
  h2o_q4_replay: 'H2O-Q4 + Replay',
  h2o_q4_noreplay: 'H2O-Q4 (no replay)',
  hybrid_novel: 'CFv1',
  cf2_c2c_calibrated: 'CFv2 Calibrated',
  cf2_c2b_unified: 'CFv2 Unified',
  h2o_q4: 'H2O-Q4',
  kivi_2bit: 'KIVI-2bit',
  d2o_merge: 'D2O',
  kvmerger_cosine: 'KVMerger',
  full_kv: 'Full KV (100% BF16)',
  quest_query_aware: 'Quest (106% KV)',
  sparse_only: 'Atomic Spans (P1)',
  hybrid_delta: 'Hybrid Delta',
  h2o_age_norm: 'H2O',
  fixed_grid_ablation: 'Fixed Grid',
  token_topk_surprise: 'Token Top-K',
  streaming_rerotated: 'StreamingLLM',
  snapkv_maxpool5: 'SnapKV',
};

export function shortPointName(point: Pick<ParetoPoint, 'id' | 'name'>): string {
  return SHORT_POINT_NAMES[point.id] ?? point.name;
}

export function groupLabel(group: string): string {
  return (GROUP_LABELS as Record<string, string>)[group] ?? group;
}

// 3D non-dominated Pareto set where higher (comp, retr, agg) is strictly better.
export function computeParetoFrontier(points: readonly ParetoPoint[]): ParetoPoint[] {
  return points
    .filter(
      (p) =>
        !points.some(
          (q) =>
            q.id !== p.id &&
            q.comp >= p.comp &&
            q.retr >= p.retr &&
            q.agg >= p.agg &&
            (q.comp > p.comp || q.retr > p.retr || q.agg > p.agg),
        ),
    )
    // Ordered by compression so the ridge reads left to right along the x axis. The
    // tie-breakers keep the path deterministic if two methods ever share a ratio.
    .sort(
      (a, b) =>
        a.comp - b.comp || b.retr - a.retr || b.agg - a.agg || a.id.localeCompare(b.id),
    );
}

export const FRONTIER_TITLE = '3D Pareto Frontier';

export const FRONTIER_EXPLAINER =
  'No rival matches or exceeds all axes and improves at least one.';

export type FrontierSegment = {
  from: ParetoPoint;
  to: ParetoPoint;
  // Change from `from` to `to`: compression in x, retrieval and aggregation in points.
  dComp: number;
  dRetr: number;
  dAgg: number;
};

export type FrontierSummary = {
  methods: ParetoPoint[];
  segments: FrontierSegment[];
  countLabel: string;
};

export function describeFrontier(points: readonly ParetoPoint[]): FrontierSummary {
  const methods = computeParetoFrontier(points);
  const segments: FrontierSegment[] = [];
  for (let i = 0; i < methods.length - 1; i++) {
    const from = methods[i];
    const to = methods[i + 1];
    segments.push({
      from,
      to,
      dComp: to.comp - from.comp,
      dRetr: to.retr - from.retr,
      dAgg: to.agg - from.agg,
    });
  }
  return {
    methods,
    segments,
    countLabel: `${methods.length} non-dominated ${methods.length === 1 ? 'method' : 'methods'}`,
  };
}

// "+6.19x", "-10.4 pts", "0.0 pts": explicit sign, plain hyphen-minus, never a dash glyph.
export function formatSignedDelta(value: number, digits: number, unit: string): string {
  const rounded = Number(value.toFixed(digits));
  const sign = rounded > 0 ? '+' : rounded < 0 ? '-' : '';
  return `${sign}${Math.abs(rounded).toFixed(digits)}${unit}`;
}

export function percentOfFullKv(memMib: number, fullKvMib: number): string {
  if (!fullKvMib) return '';
  return `${((memMib / fullKvMib) * 100).toFixed(1)}%`;
}
