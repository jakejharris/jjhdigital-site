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
      'Promoted Context Folding default (KEEP_COUNT_REALLOC gate): stores real-token RHT-Q4 leaders with conserved integer counts n_i and a single document-calibrated count scalar per KV head, reallocating 44 B/slot phase metadata into ~7% more standard-layer slots plus transactional raw-ID replay under one per-session byte cap.',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper PDF · forthcoming',
  },
  cf_phase: {
    explainer:
      'Four-band rotary phase extension of Context Folding: adds 44 B/slot spectral-RoPE phase metadata and quenched Fenton-Wilkinson + Bessel readout calibration. Reaches 72.8% M4C at 16K (+4.06 pp vs CF-Count-Realloc, p_raw=0.0576) but is rejected by the prespecified gate at 2.02x summed wall_sec latency.',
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
    title: 'Per-Session Byte Ledger',
    summary:
      'Each configured per-session cap covers KV, scales, metadata, statistics, and replay log (15% at 4K, 12.5% = 8x at 16K). Covering L tokens costs 3L + 16 log bytes (O(L)), and a fixed-size ring bounds bytes by dropping older coverage; process overhead, snapshots, scratch, and peak VRAM remain separate.',
    facts: [
      'Layer 0 stays in BF16 and later leaders use Q4 after the TurboQuant Layer-0 vs later-layers 6.4x logit MAE sensitivity audit.',
      'CF-Phase metadata costs 44 B/slot; value residuals in CF-Witness+Val cost 18 B/head.',
      'Matched baselines (H2O-Q4+Replay, KeyDiff) are evaluated under the same configured per-session cap and hardware within each cell.',
    ],
  },
  {
    id: 'count-realloc-core-ruler',
    title: 'Count-Only Reallocation & 16K Tradeoff',
    summary:
      'Real-token RHT-Q4 leaders store conserved integer counts n_i >= 1 (sum n_i = N) with default softmax bias log(1 + (n - 1) exp(beta)) using document-only beta frozen before questions. Across four validation documents, count-only readout achieved 88.8% of CF-Phase output-L2 reduction over log n, letting CF-Count-Realloc add ~7% more standard-layer slots.',
    facts: [
      'Locked 4K N=64 Core (Qwen2.5-3B-Instruct, 15% cap): CF-Count-Realloc 0.788 M4C vs H2O-Q4+Replay 0.736 (+5.17 pp [+0.57, +9.73], p_raw=0.0360, p_holm=0.1102; Full KV 0.893).',
      'Locked 16K tradeoff (12.5% cap): CF-Witness -> CF-Witness+Val shifts 16K Core M4C 0.704 -> 0.691 (S2: -1.32 pp) while lifting RULER-6 mean 0.508 -> 0.531 (S4: +4.09 pp vs H2O-Q4+Replay 0.490, 83.1% of Full KV 0.639).',
      'M4C is the equal average of Needle EM, Overflow EM, aggregation F1, and exact QA containment; PPL (lower is better) is measured without replay.',
    ],
  },
  {
    id: 'transactional-replay',
    title: 'Transactional Replay & Conservation',
    summary:
      'Covering L tokens in the raw token-ID replay log costs 3L + 16 bytes (O(L)); a fixed-size ring bounds bytes by dropping older coverage. During query-triggered replay, victims are folded first and re-encoded singletons debit eligible donors: counts balance exactly (sum n_i = N), while ancestry and attention mass are approximate.',
    facts: [
      'Pre-validated 1:1 replay swaps obey K <= M - P - U and K <= M - 1 before committing to live KV.',
      'Count conservation enforces sum n_i = N after evictions, merges, and replay swaps; donor ancestry and attention mass remain approximate.',
      'Without replay at 16K N=64 (H5, Holm-significant), CF-Count-Realloc scores 0.547 M4C vs H2O-Q4 (no replay) 0.368 (+17.86 pp [+12.10, +23.66], p_holm=0.00006).',
    ],
  },
  {
    id: 'confirmatory-production',
    title: 'Locked N=64 & Pure-CF ERNIE-5.5',
    summary:
      'All four confirmatory N=64 suites (18/18 shards, 64 items/task) are locked across Qwen2.5-3B-Instruct (4K Core, 16K Core, 16K RULER-6) and SmolLM2-1.7B-Instruct (4K Core), alongside matched pure-CF ERNIE-5.5 benchmarks (ea91082) on 4x DGX Spark TP=4.',
    facts: [
      'SmolLM2-1.7B-Instruct 4K Core (H3 honest tie): CF-Count-Realloc (0.572) and H2O-Q4+Replay (0.572, +0.05 pp, p_holm=0.9892) tie on M4C; CF reaches ~96.8% of Full KV (0.591), wins 3/4 tasks, and lowers PPL by -0.23 (7.77 vs 7.99, unrounded delta).',
      'Pure-CF ERNIE-5.5 (ea91082, zero general MLA/mHC speedups): 30/30 (100%) short-suite recall, post-wave rank-0 MemAvailable 21.39 GiB at 15K C=16 (vs 19.95 GiB dd0a1f7, 16.77 GiB Stock BF16 after an extra C=8 wave), +12-15% TTFT at 15K-32K, and at 64K C=4 both arms returned 1/4 visible hits with unequal completions (512 vs 460 tok over 69.69 vs 66.41 s, precluding an E2E ranking) while Dec-Win rises +22.7%.',
      'The interactive 3D Pareto explorer leads with the three locked confirmatory N=64 Core suites and preserves the full baseline-field sweeps and scaling archive in its tabs and tables below.',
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
  full_kv: 'Full KV (Oracle)',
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
