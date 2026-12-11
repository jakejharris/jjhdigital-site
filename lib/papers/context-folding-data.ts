import rawData from './context-folding-pareto.json';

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

export type DominatedBox = {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  zMin: number;
  zMax: number;
};

export type ParetoDataset = {
  label: string;
  status: string;
  length?: number;
  sampleCount?: number;
  splitDigest: string;
  fullKvMib: number;
  dominatedBox?: DominatedBox;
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

// Drop in a published PDF or arXiv URL to turn the header and method slots into live links.
export const PAPER_PDF_URL: string | null = null;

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
    name: 'SmolLM2-1.7B',
    architecture: 'Full MHA',
    label: 'SmolLM2-1.7B on Hugging Face',
    href: 'https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B',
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
  hybrid_novel: {
    explainer:
      'Context Folding pairs surprisal-guided atomic span preservation (Pillar 1) with a folded recurrent state (Pillar 2). Together they keep exact verbatim facts and whole-document statistics in constant O(1) memory.',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper PDF · forthcoming',
  },
  cf2_c2c_calibrated: {
    explainer:
      '4-bit Hadamard KV mass store (+log(n_i)) paired with document-only quenched Fenton-Wilkinson + 4-band Bessel readout. Hits 78.0% 4K macro (7.19x, 100% S-NIAH, 11.81 PPL) and best compressed 16K PPL (12.65) with zero learned parameters.',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper PDF · forthcoming',
  },
  cf2_c2b_unified: {
    explainer:
      'Zero-parameter RHT-Q4 mass store with spectral-RoPE Ward merging and pinned atoms-win replay. Leads sealed 16K accuracy at 64.9% macro (8.19x, 79.2% retrieval, 76.1% aggregation).',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper PDF · forthcoming',
  },
  kvmerger_cosine: {
    explainer:
      'Merges adjacent keys by cosine similarity with Gaussian weights. Under query-blind byte matching, post-RoPE phase cancellation drops it to 21.2% macro at 4K and 18.3% at 16K.',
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
      'Strict-byte control pairing the exact same 4-bit RHT-Q4 storage used by CFv2 with age-normalized H2O eviction, with zero folding and zero replay. It isolates how much gain comes from 4-bit quantization alone (44.1% 4K / 40.4% 16K macro) versus Context Folding (+33.9pp at 4K, +24.5pp at 16K).',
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
      'Strict-byte reimplementation of KIVI 2-bit asymmetric quantization (per-channel keys, per-token values, group size 128). Keeping nearly all tokens at 2 bits avoids eviction, yet heavy quantization noise collapses macro accuracy to 22.9% at 4K (19.28 PPL) and 19.9% at 16K (25.04 PPL).',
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
      'Strict-byte reimplementation of Dynamic Discriminative Operations (D2O), which merges evicted KV entries into retained tokens via exponential-cosine weights. Under query-blind compression it reaches 21.9% macro at 4K and 21.2% at 16K.',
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
      'Standard Transformers store every past token Key and Value tensor uncompressed in memory. That sets the upper-bound accuracy ceiling at the cost of linear O(L) VRAM growth, reaching roughly 193 GiB at 1M tokens on SmolLM2-1.7B.',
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
    id: 'kv-cache-basics',
    title: 'KV Cache Basics',
    summary:
      'Transformers cache Key and Value vectors for every past token, so memory grows linearly O(L) with prompt length. O(1) compression caps live KV RAM at a fixed ceiling regardless of context size.',
    facts: [
      'Full KV on SmolLM2-1.7B takes 773 MiB at 4K and scales to ~193 GiB at 1M tokens.',
      'Qwen2.5-3B (GQA 8:1) still grows linearly from 144 MiB (4K) to 577 MiB (16K).',
      'CFv2 holds live KV to 20.1 MiB at 4K (7.19x) and 70.4 MiB at 16K (8.19x).',
    ],
  },
  {
    id: 'three-way-tradeoff',
    title: 'The 3-Way Tradeoff',
    summary:
      'Aggressive KV compression usually forces a tradeoff between RAM, verbatim needle recall, and global aggregation (counting frequent themes across the whole document). On the 3D plot, Pareto dominance means winning across all three axes at once.',
    facts: [
      '4K sealed: CFv2 Calibrated hits 78.0% macro (2.0x CFv1, 3.7x KVMerger; p<=0.037).',
      '16K sealed: CFv2 Unified holds 64.9% macro (2.3x CFv1, 3.5x KVMerger).',
    ],
  },
  {
    id: 'how-context-folding-works',
    title: 'How Context Folding Works',
    summary:
      'Earlier CFv1 paired 1D dynamic programming spans with a folded state; current Context Folding (CFv2) unifies 4-bit Hadamard mass storage, quenched Fenton-Wilkinson + Bessel readout, and pinned atoms-win replay.',
    facts: [
      'Zero learned parameters; transfers zero-shot to full MHA SmolLM2-1.7B (100% S-NIAH, 5.90 PPL).',
      'Open limits: 16K multi-doc QA trails Full KV (25% vs 83.3%) and prefill awaits fused CUDA kernels.',
    ],
  },
  {
    id: 'sealed-query-blind-eval',
    title: 'Sealed Query-Blind Eval',
    summary:
      'Every document is compressed before seeing the question (doc_then_query) under strict measured bytes and strict_byte_match=True grading on sealed held-out splits.',
    facts: [
      'All seven tabs report sealed_complete splits (L=4096 N=24, L=8192 N=16, L=16384 N=12).',
      'Full SHA-256 split digests are published below every results table.',
    ],
  },
];

export const GROUP_LABELS: Record<ParetoGroup, string> = {
  ours: 'Context Folding · O(1)',
  oracle: 'Oracle · O(L)',
  ol: 'O(L) Storage',
  ablation: 'Ablation · O(1)',
  baseline: 'Baseline · O(1)',
};

export const SHORT_POINT_NAMES: Record<string, string> = {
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
  'The ridge links the methods that no other tested method beats on all three axes at once: compression, retrieval, and aggregation.';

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
