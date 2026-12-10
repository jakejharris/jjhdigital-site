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
      'CF2 C2-C Calibrated packs 4-bit Hadamard-rotated KV slots with integer multiplicity (+log(n_i) Boltzmann mass) and models RoPE phase dispersion via document-only 2x2 Gauss-Newton quenched Fenton-Wilkinson + 4-band Bessel readout. On sealed 4K blind_test (7.19x strict bytes, zero learned params), it reaches 78.0% macro (90% of Full KV, 2.0x v1, 3.7x KVMerger), 100.0% S-NIAH, 82.8% aggregation, and 11.81 PPL; on 16K sealed (8.19x), it delivers the lowest compressed PPL (12.65).',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper v02 PDF · forthcoming',
  },
  cf2_c2b_unified: {
    explainer:
      'CF2 C2-B Unified pairs zero-parameter RHT-Q4 mass storage with spectral-RoPE Ward merging and pinned atoms-win replay under strict measured byte accounting. On sealed 16K blind_test (8.19x, 70.4 MiB vs 576.5 MiB Full KV), it leads compressed accuracy at 64.9% macro (2.3x v1, 3.5x KVMerger), 79.2% exact retrieval, 76.1% aggregation, and 12.71 PPL.',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL ? undefined : 'Paper v02 PDF · forthcoming',
  },
  kvmerger_cosine: {
    explainer:
      'KVMerger merges consecutive tokens whose key cosine similarity exceeds a threshold using Gaussian kernel weights. Under strict query-blind byte matching (6.69x at 4K, 8.01x at 16K), naive post-RoPE averaging cancels high-frequency rotary phases, collapsing to 27.1% retrieval / 21.2% macro at 4K (15.43 PPL) and 16.7% retrieval / 18.3% macro at 16K (16.40 PPL, 0.0% QA).',
    references: [
      {
        label: 'KVMerger paper (arXiv:2407.08454)',
        href: 'https://arxiv.org/abs/2407.08454',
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
      'As a Transformer reads a document, it caches a Key and Value vector for every token in every layer so later tokens can attend back without recomputing history. Because that table grows linearly with sequence length O(L), long contexts exhaust GPU memory fast. O(1) compression replaces that growing table with a fixed memory ceiling that stays flat no matter how long the prompt gets.',
    facts: [
      'Full KV on SmolLM2-1.7B takes 773.0 MiB at 4,096 tokens (1,541.8 MiB at 8,192) and scales linearly to roughly 193 GiB at 1M tokens.',
      'Grouped-Query Attention lowers the constant factor (144.5 MiB on Qwen2.5-3B GQA 8:1; 225.0 MiB on Qwen2.5-7B GQA 7:1 at 4K), yet still grows linearly with length.',
      'Context Folding holds live KV memory flat at O(1): 99.1 MiB on SmolLM2-1.7B (7.80x), 19.6 MiB on Qwen2.5-3B (7.38x), and 30.5 MiB on Qwen2.5-7B (7.37x) at 4K.',
    ],
  },
  {
    id: 'three-way-tradeoff',
    title: 'The 3-Way Tradeoff',
    summary:
      'Compressing the KV cache usually forces a painful split across three goals: low live RAM, exact verbatim needle recall (s_niah and mk_niah), and whole-document frequency aggregation (fwe_agg). Eviction methods drop global statistics, while naive post-RoPE cosine merging cancels high-frequency rotary phases and blurs exact facts. On the 3D plot, Pareto dominance means being at least as good on every axis and strictly better on at least one.',
    facts: [
      'The shaded vellum box marks the O(1) region strictly dominated by our method (at least as good on every axis and strictly better on at least one).',
      'On sealed Qwen2.5-3B 4K (7.19x strict bytes), CF2 C2-C Calibrated reaches 78.0% macro (2.0x Paper v01, 3.7x KVMerger), 89.6% exact retrieval, and 82.8% aggregation (statistically significant across 5/5 tasks, p<=0.037).',
      'On sealed Qwen2.5-3B 16K (8.19x strict bytes), CF2 C2-B Unified holds 64.9% macro (2.3x v01, 3.5x KVMerger) and 79.2% exact retrieval versus KVMerger at 16.7% retrieval and 18.3% macro.',
    ],
  },
  {
    id: 'how-context-folding-works',
    title: 'How Context Folding Works',
    summary:
      'Context Folding 2.0 unifies 4-bit Hadamard-rotated KV storage with integer multiplicity (+log(n_i) Boltzmann mass), analytical phase-dispersion readout (quenched Fenton-Wilkinson + 4-band Bessel calibration fitted strictly from the document), and a tiny bounded token-ID tape for pinned atoms-win replay. Zero weights are trained or fine-tuned, and the mechanism transfers across both GQA and full MHA architectures without retuning.',
    facts: [
      'Paper v01 introduced 1D dynamic programming atomic spans plus folded recurrent state, scaling aggregation from 38.5% (1.7B) to 66.4% (3B) to 77.2% (7B) at 4K.',
      'Context Folding 2.0 lifts sealed 3B 4K exact retrieval from 41.7% to 89.6% (100.0% S-NIAH, 79.2% MK-NIAH) and cuts PPL from 15.40 to 11.81 while matching strict measured bytes (20.1 MiB, 7.19x).',
      'Cross-architecture zero-retuning transfer holds on full MHA SmolLM2-1.7B (H_kv=32): 100.0% S-NIAH and 5.90 PPL versus KVMerger at 0.0% S-NIAH and 7.05 PPL.',
      'Honest open limits: 16K multi-doc QA exact containment still trails Full KV (25.0% vs 83.3%), and the current Python prefill path awaits fused CUDA kernels.',
    ],
  },
  {
    id: 'sealed-query-blind-eval',
    title: 'Sealed Query-Blind Eval',
    summary:
      'In real long-context workloads, a system must compress a document before knowing what the user will ask next. Every dataset on this page uses query-blind doc_then_query compression, strict measured byte accounting, exact strict_byte_match=True grading, and sealed held-out blind_test splits with published SHA-256 digests.',
    facts: [
      'Query-aware shortcuts and naive cosine merging break once the question is hidden: SnapKV falls to 8.3% agg and KVMerger falls to 21.2% macro (0.0% QA) at 3B 4K.',
      'All seven tabs report sealed_complete blind_test splits across L=4096 (N=24), L=8192 (N=16), and L=16384 (N=12) with zero LLM-judge grading.',
      'Every split SHA-256 digest is published in the SSR results tables below for exact reproducibility.',
    ],
  },
];

export const GROUP_LABELS: Record<ParetoGroup, string> = {
  ours: 'Ours · O(1)',
  oracle: 'Oracle · O(L)',
  ol: 'O(L) Storage',
  ablation: 'Ablation · O(1)',
  baseline: 'Baseline · O(1)',
};

export const SHORT_POINT_NAMES: Record<string, string> = {
  hybrid_novel: 'Context Folding v1',
  cf2_c2c_calibrated: 'CF2 C2-C Calibrated',
  cf2_c2b_unified: 'CF2 C2-B Unified',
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
    .sort((a, b) => a.comp - b.comp);
}

export function percentOfFullKv(memMib: number, fullKvMib: number): string {
  if (!fullKvMib) return '';
  return `${((memMib / fullKvMib) * 100).toFixed(1)}%`;
}
