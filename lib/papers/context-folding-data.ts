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
      'CF2 C2-C Calibrated combines zero-parameter RHT-Q4 quantization with document-only 2x2 Gauss-Newton quenched Frank-Wolfe merging and Bessel calibration under strict 15.0% KV byte accounting (7.20x compression). On Qwen2.5-3B 4K val (N=24 core, N=12 long_qa), it reaches 71.3% 4-task macro (82.7% of val Full KV), 77.1% exact retrieval, 72.6% aggregation, 58.3% long_qa exact containment, and 8.36 PPL.',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL
      ? undefined
      : 'Preliminary 4K val split (N=24) · sealed 4K & 16K blind_test runs in progress',
  },
  cf2_c2b_unified: {
    explainer:
      'CF2 C2-B Unified pairs zero-parameter RHT-Q4 quantization with spectral-RoPE Ward merging and replay under strict 15.0% KV byte accounting (7.19x compression). On Qwen2.5-3B 4K val (N=24 core, N=12 long_qa), it leads exact retrieval at 79.2% (100% S-NIAH) with 69.7% aggregation, 33.3% long_qa exact containment, 65.3% 4-task macro, and 8.41 PPL.',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL
      ? undefined
      : 'Preliminary 4K val split (N=24) · sealed 4K & 16K blind_test runs in progress',
  },
  cf2_c2c_surp: {
    explainer:
      'CF2 C2-C + Surprisal adds causal surprisal span scoring on top of the calibrated C2-C folded cache (7.20x compression, zero learned parameters). On Qwen2.5-3B 4K val (N=24 core, N=12 long_qa), it achieves the highest long_qa exact containment among compressed methods (66.7%), with 77.1% exact retrieval, 57.8% aggregation, 69.7% 4-task macro, and 8.38 PPL.',
    references: PAPER_PDF_URL
      ? [{ label: 'Context Folding paper (PDF)', href: PAPER_PDF_URL, kind: 'paper' }]
      : [],
    forthcomingNote: PAPER_PDF_URL
      ? undefined
      : 'Preliminary 4K val split (N=24) · sealed 4K & 16K blind_test runs in progress',
  },
  kvmerger_cosine: {
    explainer:
      'KVMerger groups consecutive tokens whose key cosine similarity exceeds a threshold and merges them with Gaussian kernel weights into a fixed KV budget. Under strict 15.0% query-blind byte matching on Qwen2.5-3B 4K val (6.69x), cosine-only merging blurs rotary phase and distinct facts, falling to 14.6% retrieval, 25.1% aggregation, 0.0% long_qa, 13.6% macro, and 11.05 PPL.',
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
  qwen2_5_7b: 'qwen2_5_7b',
  qwen2_5_7b_8k: 'qwen2_5_7b',
  qwen2_5_7b_16k: 'qwen2_5_7b',
  qwen2_5_3b: 'qwen2_5_3b',
  qwen2_5_3b_cf2_val: 'qwen2_5_3b',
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
      'Compressing the KV cache usually forces a painful split across three goals: low live RAM, exact verbatim needle recall (s_niah and mk_niah), and whole-document frequency aggregation (fwe_agg). Methods that keep a few tokens lose global statistics, while methods that average everything blur exact IDs and codes. On the 3D plot, Pareto dominance means being at least as good on every axis and strictly better on at least one.',
    facts: [
      'The shaded vellum box on 4K views marks the O(1) region dominated by Context Folding (at least as good on every axis and strictly better on at least one).',
      'Across all three 4K models (1.7B, 3B, and 7B), only two methods sit on the 3D non-dominated frontier: Full KV (1.00x ceiling) and Context Folding.',
      'O(L) Quest stores ~106% of Full KV RAM; it trails Context Folding at 1.7B and 3B, and while Quest scores higher accuracy at 7B 4K it requires 7.8x more live memory (non-O(1)).',
    ],
  },
  {
    id: 'how-context-folding-works',
    title: 'How Context Folding Works',
    summary:
      'Context Folding splits constant-memory storage into two complementary pillars that cooperate inside the same fixed budget. Pillar 1 uses 1D dynamic programming over token surprisal to keep intact multi-token spans so rare identifiers are never shredded into isolated fragments. Pillar 2 folds evicted context into a recurrent summary state so the model still tracks document-wide counts and themes.',
    facts: [
      'Distributed aggregation scales cleanly with model size at 4K: 38.5% on SmolLM2-1.7B, 66.4% on Qwen2.5-3B, and 77.2% on Qwen2.5-7B (+40.3pp over Atomic Spans Only, p_holm=0.0006).',
      'At 7B 4K and 8K, Context Folding preserves exact S-NIAH retrieval (54.2% at 4K, 37.5% at 8K) where H2O and SnapKV collapse to 0.0%.',
      'At L=8192 (8.6x to 8.8x compression), Context Folding ranks #1 among O(1) methods on 4-task macro on both Qwen2.5-7B (31.6%) and SmolLM2-1.7B (16.8%); at 7B L=16384 (8.28x), it holds 50.0% S-NIAH vs H2O 0.0% and StreamingLLM 16.7% (with lower 16K aggregation due to fixed-N_coh RoPE dephasing).',
      'Preliminary Context Folding 2.0 (CF2, Qwen2.5-3B 4K val, N=24 core / N=12 long_qa, 15.0% strict KV bytes, 0 learned params): CF2 C2-C Calibrated reaches 71.3% 4-task macro (82.7% of val Full KV) at 7.20x compression (77.1% retr, 72.6% agg, 58.3% QA, 8.36 PPL), while CF2 C2-B Unified hits 79.2% retr and CF2 C2-C + Surprisal hits 66.7% QA, versus KVMerger at 13.6% macro and 0.0% QA. Sealed 4K and 16K blind_test runs are in progress.',
    ],
  },
  {
    id: 'sealed-query-blind-eval',
    title: 'Sealed Query-Blind Eval',
    summary:
      'In real long-context workloads, a system must compress a document or conversation before knowing what the user will ask next. This benchmark enforces query-blind doc_then_query compression, scores exact outputs with strict_byte_match=True, and locks held-out blind_test splits with published SHA-256 digests so nothing can leak into tuning.',
    facts: [
      'Query-aware shortcuts break once the question is hidden: SnapKV falls to 1.7% aggregation on 1.7B, 8.3% on 3B, and 7.5% on 7B at 4K.',
      'Every run uses sealed blind_test splits (L=4096 N=24, L=8192 N=16, and L=16384 N=12) with strict_byte_match=True (zero partial credit or LLM-judge grading).',
      'All six dataset SHA-256 split digests are published in the results tables below for exact reproducibility.',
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
  hybrid_novel: 'Context Folding',
  cf2_c2c_calibrated: 'CF2 C2-C Calibrated',
  cf2_c2b_unified: 'CF2 C2-B Unified',
  cf2_c2c_surp: 'CF2 C2-C + Surp',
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
