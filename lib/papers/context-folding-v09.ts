import { site } from '@/lib/site';

/**
 * Single source of truth for the Context Folding paper draft:
 * - Locked title, author/ORCID identity, and release artifact link slots
 * - Confirmatory N=64 tables (strict uniform hardware, all-buffer physical byte ledger)
 * - Honest Core vs RULER-6 tradeoff summary
 * - Pure-CF production case study on 4x DGX Spark TP=4 (ERNIE-5.5) with Table 4 TBD slots
 *
 * Dropping a published URL into RELEASE_LINKS immediately upgrades the header
 * and method references from muted "Forthcoming" labels to live external links.
 */

export const PAPER_TITLE = 'Context Folding: Smaller KV Caches Without Retraining';
export const PAPER_SHORT_TITLE = 'Context Folding';
export const PAPER_SUBTITLE = 'Smaller KV Caches Without Retraining';

export const PAPER_AUTHOR = {
  name: site.founder.name,
  affiliation: 'JJH Digital',
  orcidId: '0009-0004-4292-7223',
  orcidUrl: site.founder.orcidUrl,
} as const;

export const PAPER_PDF_URL: string | null = null;
export const ZENODO_DOI_URL: string | null = null;
export const ARXIV_URL: string | null = null;
export const CODE_REPO_URL: string | null = null;

export const RELEASE_STATUS =
  'Pre-release draft. Pending final confirmatory run for remaining locked cells.';

export type ReleaseArtifactKey = 'pdf' | 'zenodo' | 'arxiv' | 'code';

export type ReleaseArtifactSlot = {
  key: ReleaseArtifactKey;
  label: string;
  forthcomingLabel: string;
  description: string;
  url: string | null;
};

export const RELEASE_LINKS = {
  PAPER_PDF_URL,
  ZENODO_DOI_URL,
  ARXIV_URL,
  CODE_REPO_URL,
  RELEASE_STATUS,
} as const;

export const RELEASE_ARTIFACT_SLOTS: readonly ReleaseArtifactSlot[] = [
  {
    key: 'pdf',
    label: 'Paper PDF',
    forthcomingLabel: 'Paper PDF (forthcoming)',
    description: 'Full manuscript PDF',
    url: PAPER_PDF_URL,
  },
  {
    key: 'zenodo',
    label: 'Zenodo DOI',
    forthcomingLabel: 'Zenodo DOI (forthcoming)',
    description: 'Frozen reproducibility archive and DOI',
    url: ZENODO_DOI_URL,
  },
  {
    key: 'arxiv',
    label: 'arXiv (cs.CL / cs.LG)',
    forthcomingLabel: 'arXiv cs.CL / cs.LG (forthcoming)',
    description: 'Preprint record on arXiv',
    url: ARXIV_URL,
  },
  {
    key: 'code',
    label: 'Code & Eval',
    forthcomingLabel: 'Code & Eval (forthcoming)',
    description: 'Reproducible evaluation artifact',
    url: CODE_REPO_URL,
  },
];

export type ConfirmatoryTaskBreakdown = {
  sNiah?: number | null;
  mkNiah?: number | null;
  fweAgg?: number | null;
  qa?: number | null;
};

export type ConfirmatoryRow = {
  id: string;
  method: string;
  regime: string;
  primaryMetric: number | null;
  /** Optional long-context perplexity slot (null renders as TBD). */
  ppl?: number | null;
  /** Optional per-task scores for one-edit population at final lock. */
  tasks?: ConfirmatoryTaskBreakdown;
  deltaNote: string;
  hero?: boolean;
  oracle?: boolean;
  tbdLabel?: string;
};

export type ConfirmatoryTable = {
  id: string;
  title: string;
  model: string;
  contextLabel: string;
  budgetLabel: string;
  sampleCount: number;
  lockStatus: string;
  metricHeader: string;
  showPplColumn: boolean;
  note: string;
  rows: readonly ConfirmatoryRow[];
};

export const CONFIRMATORY_PROTOCOL_SUMMARY =
  'Untouched N=64 confirmatory split on uniform hardware under a single all-buffer physical byte ledger (KV store, metadata, and 3 B/tok replay log counted toward one cap; Layer 0 kept in BF16 after a same-device 6.4x logit MAE sensitivity audit).';

export const CONFIRMATORY_N64_TABLES: readonly ConfirmatoryTable[] = [
  {
    id: 'qwen2_5_3b_4k',
    title: 'Qwen2.5-3B · 4K Core (15% KV Cap)',
    model: 'Qwen2.5-3B-Instruct (GQA 8:1)',
    contextLabel: '4K context',
    budgetLabel: '15% all-buffer KV cap',
    sampleCount: 64,
    lockStatus: 'Complete N=64',
    metricHeader: 'M4C',
    showPplColumn: true,
    note: 'Qwen2.5-3B-Instruct · N=64 confirmatory · 15% all-buffer cap · Full KV and PPL slots await final table export.',
    rows: [
      {
        id: 'full_kv',
        method: 'Full KV (Oracle)',
        regime: 'Oracle · O(L)',
        primaryMetric: null,
        ppl: null,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: 'Uncompressed BF16 upper bound (pending final table export)',
        oracle: true,
        tbdLabel: 'TBD (final lock)',
      },
      {
        id: 'cf_count_realloc',
        method: 'CF-Count-Realloc',
        regime: 'Context Folding + Replay',
        primaryMetric: 0.728,
        ppl: null,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: '+8.7 pp vs H2O-Q4+Replay, +2.2 pp vs CF-Phase; drops phase metadata for ~7% more leaders',
        hero: true,
      },
      {
        id: 'cf_phase',
        method: 'CF-Phase',
        regime: 'Context Folding + Replay',
        primaryMetric: 0.706,
        ppl: null,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: '4-band RoPE phase modeling with document-only 1D Gauss-Newton beta_h',
      },
      {
        id: 'h2o_q4_replay',
        method: 'H2O-Q4+Replay',
        regime: 'Strict-Byte Control',
        primaryMetric: 0.641,
        ppl: null,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: 'Matched 4-bit RHT-Q4 eviction plus byte-counted 3 B/tok replay log',
      },
      {
        id: 'cf_count_realloc_nr',
        method: 'CF-Count-Realloc (no replay)',
        regime: 'Context Folding · No Replay',
        primaryMetric: 0.502,
        ppl: null,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: '+12.3 pp vs H2O-Q4 (no replay); count-only readout captures 88.7% of output-L2 gain',
      },
      {
        id: 'h2o_q4_nr',
        method: 'H2O-Q4 (no replay)',
        regime: 'Strict-Byte Control',
        primaryMetric: 0.379,
        ppl: null,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: '4-bit RHT-Q4 eviction control without folding or replay',
      },
    ],
  },
  {
    id: 'qwen2_5_3b_16k_core',
    title: 'Qwen2.5-3B · 16K Core (12.5% KV = 8x Cap)',
    model: 'Qwen2.5-3B-Instruct (GQA 8:1)',
    contextLabel: '16K context',
    budgetLabel: '12.5% all-buffer KV cap (8x)',
    sampleCount: 64,
    lockStatus: '6/8 cells locked',
    metricHeader: 'M4C',
    showPplColumn: false,
    note: 'Qwen2.5-3B-Instruct · N=64 confirmatory · 12.5% (8x) all-buffer cap · 6/8 cells locked, 2 cells pending final confirmatory run.',
    rows: [
      {
        id: 'full_kv',
        method: 'Full KV (Oracle)',
        regime: 'Oracle · O(L)',
        primaryMetric: 0.781,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: 'Uncompressed BF16 reference (100% KV)',
        oracle: true,
      },
      {
        id: 'cf_count_realloc',
        method: 'CF-Count-Realloc',
        regime: 'Context Folding',
        primaryMetric: null,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: 'Count-only reallocation (~7% more leaders inside 8x cap)',
        tbdLabel: 'Pending final confirmatory run',
      },
      {
        id: 'cf_phase',
        method: 'CF-Phase',
        regime: 'Context Folding',
        primaryMetric: 0.685,
        tasks: { sNiah: 0.922, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: '87.7% of Full KV, s_niah 0.922, +33.6 pp vs H2O-Q4 (no replay)',
        hero: true,
      },
      {
        id: 'cf_count_fixed44',
        method: 'CF-Count (fixed 44 B)',
        regime: 'Context Folding',
        primaryMetric: 0.663,
        tasks: { sNiah: 0.953, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: 'Fixed 44-byte leader budget; s_niah 0.953',
      },
      {
        id: 'cf_witness',
        method: 'CF-Witness',
        regime: 'Context Folding Ext.',
        primaryMetric: 0.663,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: 'Adds Layer-0 reciprocal-neighbor survivor certificates',
      },
      {
        id: 'cf_witness_val',
        method: 'CF-Witness+Val',
        regime: 'Context Folding Ext.',
        primaryMetric: 0.644,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: 'Survivor certificates plus 18-byte gated value residuals (tuned for RULER-6)',
      },
      {
        id: 'h2o_q4_replay',
        method: 'H2O-Q4+Replay',
        regime: 'Strict-Byte Control',
        primaryMetric: null,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: 'Matched 4-bit RHT-Q4 eviction plus byte-counted replay log',
        tbdLabel: 'Pending final confirmatory run',
      },
      {
        id: 'h2o_q4_nr',
        method: 'H2O-Q4 (no replay)',
        regime: 'Strict-Byte Control',
        primaryMetric: 0.349,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: '4-bit RHT-Q4 eviction control without folding or replay',
      },
    ],
  },
  {
    id: 'qwen2_5_3b_16k_ruler6',
    title: 'Qwen2.5-3B · 16K RULER-6 (12.5% KV = 8x Cap)',
    model: 'Qwen2.5-3B-Instruct (GQA 8:1)',
    contextLabel: '16K context',
    budgetLabel: '12.5% all-buffer KV cap (8x)',
    sampleCount: 64,
    lockStatus: '4/5 compressed cells locked',
    metricHeader: 'Macro',
    showPplColumn: false,
    note: 'Qwen2.5-3B-Instruct · N=64 confirmatory RULER-6 · 12.5% (8x) all-buffer cap · 4/5 compressed cells locked plus Full KV oracle.',
    rows: [
      {
        id: 'full_kv',
        method: 'Full KV (Oracle)',
        regime: 'Oracle · O(L)',
        primaryMetric: 0.639,
        deltaNote: 'Uncompressed BF16 reference (100% KV)',
        oracle: true,
      },
      {
        id: 'cf_witness_val',
        method: 'CF-Witness+Val',
        regime: 'Context Folding Ext.',
        primaryMetric: 0.531,
        deltaNote: '83.1% of Full KV, +4.1 pp vs H2O-Q4+Replay, +16.1 pp vs KeyDiff',
        hero: true,
      },
      {
        id: 'cf_witness',
        method: 'CF-Witness',
        regime: 'Context Folding Ext.',
        primaryMetric: 0.508,
        deltaNote: 'Layer-0 reciprocal-neighbor survivor certificates (+1.8 pp vs H2O-Q4+Replay)',
      },
      {
        id: 'cf_count_realloc',
        method: 'CF-Count-Realloc',
        regime: 'Context Folding',
        primaryMetric: null,
        deltaNote: 'Count-only leader reallocation evaluated on RULER-6',
        tbdLabel: 'Pending final confirmatory run',
      },
      {
        id: 'h2o_q4_replay',
        method: 'H2O-Q4+Replay',
        regime: 'Strict-Byte Control',
        primaryMetric: 0.49,
        deltaNote: 'Matched 4-bit RHT-Q4 eviction plus byte-counted replay',
      },
      {
        id: 'keydiff',
        method: 'KeyDiff',
        regime: 'Baseline',
        primaryMetric: 0.37,
        deltaNote: 'Key-diversity eviction baseline at matched 8x byte budget',
      },
    ],
  },
  {
    id: 'smollm2_1_7b_4k',
    title: 'SmolLM2-1.7B · 4K Core (15% KV Cap)',
    model: 'SmolLM2-1.7B (Full MHA)',
    contextLabel: '4K context',
    budgetLabel: '15% all-buffer KV cap',
    sampleCount: 64,
    lockStatus: 'Complete N=64',
    metricHeader: 'M4C',
    showPplColumn: false,
    note: 'SmolLM2-1.7B (Full MHA) · N=64 confirmatory · 15% all-buffer cap · Complete confirmatory split.',
    rows: [
      {
        id: 'full_kv',
        method: 'Full KV (Oracle)',
        regime: 'Oracle · O(L)',
        primaryMetric: 0.485,
        deltaNote: 'Uncompressed BF16 reference (Full MHA)',
        oracle: true,
      },
      {
        id: 'cf_count_realloc',
        method: 'CF-Count-Realloc',
        regime: 'Context Folding',
        primaryMetric: 0.469,
        deltaNote: '96.7% of Full KV, wins 3/4 tasks, -0.22 PPL vs H2O-Q4+Replay, +35.4 pp vs KeyDiff',
        hero: true,
      },
      {
        id: 'h2o_q4_replay',
        method: 'H2O-Q4+Replay',
        regime: 'Strict-Byte Control',
        primaryMetric: 0.47,
        deltaNote: 'Honest M4C tie (0.470 vs 0.469); +0.22 worse PPL and loses 3 of 4 individual tasks',
      },
      {
        id: 'keydiff',
        method: 'KeyDiff',
        regime: 'Baseline',
        primaryMetric: 0.115,
        deltaNote: 'Key-diversity eviction baseline at matched 15% cap',
      },
    ],
  },
];

export const CORE_VS_RULER_TRADEOFF = {
  eyebrow: 'EXPLICIT ARCHITECTURAL TRADEOFF · CORE VS RULER-6',
  title: 'Count-only reallocation leads Core; witness + value residuals lead RULER-6',
  body: 'Under a fixed 12.5% (8x) physical byte ledger, spending bytes on survivor certificates and 18-byte gated value residuals leaves fewer leader slots for Core tasks (CF-Witness+Val 0.644 vs CF-Phase 0.685 on 16K Core), but lifts multi-hop and variable-tracking RULER-6 macro to 0.531 (83.1% of Full KV, +4.1 pp over H2O-Q4+Replay, +16.1 pp over KeyDiff). Neither variant is hidden: both sit on the same strict byte ledger.',
} as const;

export type ProductionMetricItem = {
  id: string;
  label: string;
  value: string | null;
  detail: string;
  tbdLabel?: string;
};

export const PRODUCTION_CASE_STUDY = {
  id: 'cf_ernie_unified',
  systemName: 'CF-ERNIE-Unified',
  hardware: '4x DGX Spark (TP=4)',
  model: 'ERNIE-5.5',
  scopeBadge: 'Pure Context Folding · Zero General Engine Speedups Mixed In',
  summary:
    'Production deployment of pure Context Folding on a 4-rank DGX Spark tensor-parallel cluster serving ERNIE-5.5. No unrelated attention or runtime speedups are mixed into these measurements: every gain and memory bound comes strictly from the Context Folding cache and TP-striped recovery archive.',
  lockedMetrics: [
    {
      id: 'recovery_archive',
      label: 'TP-Striped Recovery Archive',
      value: '128K tokens',
      detail: 'Distributed across TP=4 ranks inside the strict physical ledger',
    },
    {
      id: 'concurrency_cap',
      label: 'Serving Concurrency & Cap',
      value: 'S=16 · CAP=262K',
      detail: 'Sustained concurrent slots at 262K aggregate KV capacity',
    },
    {
      id: 'ram_headroom',
      label: 'Free RAM Headroom / Rank',
      value: '20.9 to 23.5 GiB',
      detail: 'Measured free memory remaining on every TP=4 rank under load',
    },
    {
      id: 'correctness_probes',
      label: 'Long-Context Probes',
      value: '5/5 pass',
      detail: 'Verified on 64K Copy-on-Write (CoW) and 123K NIAH probes',
    },
  ] as readonly ProductionMetricItem[],
  table4Slots: [
    {
      id: 'decode_window_throughput',
      label: 'Decode-window throughput',
      value: null,
      detail: 'Matched pure-CF TP=4 decode-window measurement (Table 4 refresh)',
      tbdLabel: 'TBD (final lock)',
    },
    {
      id: 'end_to_end_throughput',
      label: 'End-to-end throughput',
      value: null,
      detail: 'Matched prefill + decode throughput under pure Context Folding',
      tbdLabel: 'TBD (final lock)',
    },
    {
      id: 'retrieval_64k',
      label: '64K retrieval accuracy',
      value: null,
      detail: 'Matched 64K retrieval wave on ERNIE-5.5 TP=4',
      tbdLabel: 'TBD (final lock)',
    },
    {
      id: 'locked_artifact_sha',
      label: 'Locked commit / artifact SHA',
      value: null,
      detail: 'Frozen reproducibility digest paired with Zenodo release',
      tbdLabel: 'TBD (final lock)',
    },
  ] as readonly ProductionMetricItem[],
} as const;

export function formatConfirmatoryScore(value: number | null): string {
  if (value === null) return 'TBD';
  return value.toFixed(3);
}
