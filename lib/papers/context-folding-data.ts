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
  macro: number;
  ppl: number;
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

export function getMethodGuide(methodId: string, datasetKey?: string): MethodGuide | null {
  const base = METHOD_GUIDES[methodId];
  if (!base) return null;

  if (methodId === 'full_kv' && datasetKey && datasetKey in MODEL_LINKS) {
    const modelRef = MODEL_LINKS[datasetKey as keyof typeof MODEL_LINKS];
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
      'Full KV on SmolLM2-1.7B takes 773.0 MiB at 4,096 tokens and scales linearly to roughly 193 GiB at 1M tokens.',
      'Grouped-Query Attention (Qwen2.5-3B GQA 8:1) reduces Full KV to 144.5 MiB at 4,096 tokens, yet still grows linearly with length.',
      'Context Folding holds live KV memory flat at 99.1 MiB on SmolLM2-1.7B (7.80x) and 19.6 MiB on Qwen2.5-3B (7.38x).',
    ],
  },
  {
    id: 'three-way-tradeoff',
    title: 'The 3-Way Tradeoff',
    summary:
      'Compressing the KV cache usually forces a painful split across three goals: low live RAM, exact verbatim needle recall (s_niah and mk_niah), and whole-document frequency aggregation (fwe_agg). Methods that keep a few tokens lose global statistics, while methods that average everything blur exact IDs and codes. On the 3D plot, Pareto dominance means being at least as good on every axis and strictly better on at least one.',
    facts: [
      'The shaded vellum box marks the O(1) region dominated by Context Folding (at least as good on every axis and strictly better on at least one).',
      'Only two methods sit on the 3D non-dominated frontier in both models: Full KV (uncompressed 1.00x ceiling) and Context Folding.',
      'Even O(L) Quest (106% stored KV) falls behind Context Folding on both exact retrieval and distributed aggregation.',
    ],
  },
  {
    id: 'how-context-folding-works',
    title: 'How Context Folding Works',
    summary:
      'Context Folding splits constant-memory storage into two complementary pillars that cooperate inside the same fixed budget. Pillar 1 uses 1D dynamic programming over token surprisal to keep intact multi-token spans so rare identifiers are never shredded into isolated fragments. Pillar 2 folds evicted context into a recurrent summary state so the model still tracks document-wide counts and themes.',
    facts: [
      'Pillar 1 alone (Atomic Spans Only) rescues exact retrieval to 35.4% on SmolLM2-1.7B, yet drops to 6.4% on aggregation.',
      'Adding Pillar 2 lifts aggregation 6.0x on SmolLM2-1.7B (38.5%) and 2.06x on Qwen2.5-3B (66.4%, 86% of Full KV) in strictly less RAM.',
      'Keeping contiguous spans matters: replacing spans with single tokens (Token Top-K, S=1) drops retrieval from 35.4% to 22.9% on SmolLM2-1.7B.',
    ],
  },
  {
    id: 'sealed-query-blind-eval',
    title: 'Sealed Query-Blind Eval',
    summary:
      'In real long-context workloads, a system must compress a document or conversation before knowing what the user will ask next. This benchmark enforces query-blind doc_then_query compression, scores exact outputs with strict_byte_match=True, and locks the held-out blind_test split with published SHA-256 digests so nothing can leak into tuning.',
    facts: [
      'Query-aware shortcuts break once the question is hidden: SnapKV falls to 1.7% aggregation on SmolLM2-1.7B and 8.3% on Qwen2.5-3B.',
      'Every run uses identical L=4096, N=24 sealed prompts with strict_byte_match=True (zero partial credit or LLM-judge grading).',
      'Both dataset SHA-256 split digests are published in the results tables below for exact reproducibility.',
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
  full_kv: 'Full KV (Oracle)',
  quest_query_aware: 'Quest (106% KV)',
  sparse_only: 'Atomic Spans (P1)',
  hybrid_delta: 'Hybrid Delta',
  h2o_age_norm: 'H2O (6.7x)',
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
