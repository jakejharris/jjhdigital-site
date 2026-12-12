import { site } from '@/lib/site';

/**
 * Single source of truth for the Context Folding v09 draft:
 * - Locked title, author/publisher/ORCID identity, and release artifact link slots
 * - Confirmatory N=64 draft tables (hardware matched within cells; configured per-session cap)
 * - Descriptive provisional 16K Core vs RULER-6 tradeoff summary
 * - Standalone ERNIE-5.5 internal smoke test (ea91082) & pending matched Table 4 refresh
 *
 * Dropping a published URL into RELEASE_LINKS immediately upgrades the header
 * and method references from muted "Forthcoming" labels to live external links.
 */

export const PAPER_TITLE = 'Context Folding: Smaller KV Caches Without Retraining';
export const PAPER_SHORT_TITLE = 'Context Folding';
export const PAPER_SUBTITLE = 'Smaller KV Caches Without Retraining';

export const PAPER_AUTHOR = {
  name: site.founder.name,
  publisher: 'JJH Digital',
  affiliation: 'JJH Digital',
  orcidId: '0009-0004-4292-7223',
  orcidUrl: site.founder.orcidUrl,
} as const;

export const PAPER_PDF_URL: string | null = null;
export const ZENODO_DOI_URL: string | null = null;
export const ARXIV_URL: string | null = null;
export const CODE_REPO_URL: string | null = null;

export const RELEASE_STATUS =
  'Draft results from confirmatory N=64 runs. Remaining 16K cells and matched ERNIE Table 4 refresh are pending.';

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
  /** Optional long-context perplexity slot (lower is better, measured without replay; null renders as TBD). */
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
  tabLabel: string;
  title: string;
  model: string;
  contextLabel: string;
  budgetLabel: string;
  sampleCount: number;
  provisional: boolean;
  lockStatus: string;
  metricHeader: string;
  showPplColumn: boolean;
  note: string;
  rows: readonly ConfirmatoryRow[];
};

export const CONFIRMATORY_PLAIN_INTRO =
  'These four tabs compare Context Folding with other ways of saving memory, using 64 test items per task. The 4K runs are complete and the 16K runs are still finishing, with pending cells marked TBD. The notes, their bookkeeping, and the re-read index all count toward the same memory cap.';

export const CONFIRMATORY_PROTOCOL_SUMMARY =
  'Protocol: 64 items/task, hardware matched within cells. Each per-session cap covers KV, scales, metadata, statistics, and replay log; covering L tokens costs 3L + 16 log bytes, O(L), and a fixed-size ring drops older coverage. Process overhead, snapshots, scratch, and peak VRAM are separate. Layer 0 BF16, later leaders Q4. M4C = equal average of Needle EM, Overflow EM, aggregation F1, and QA containment. PPL (lower is better) is measured without replay.';

export const CONFIRMATORY_N64_TABLES: readonly ConfirmatoryTable[] = [
  {
    id: 'qwen2_5_3b_4k',
    tabLabel: 'Qwen2.5-3B · 4K Core',
    title: 'Qwen2.5-3B-Instruct · 4K Core (15% Cap)',
    model: 'Qwen2.5-3B-Instruct (GQA 8:1)',
    contextLabel: '4K context',
    budgetLabel: '15% per-session cap',
    sampleCount: 64,
    provisional: false,
    lockStatus: 'Complete cell · 64/task',
    metricHeader: 'M4C',
    showPplColumn: true,
    note: 'Qwen2.5-3B-Instruct · 64 items/task · 15% per-session cap · Completed compressed cell. Full KV reference and PPL (lower is better, measured without replay) await final table export.',
    rows: [
      {
        id: 'full_kv',
        method: 'Full KV reference',
        regime: 'Full KV · O(L)',
        primaryMetric: null,
        ppl: null,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: 'Uncompressed BF16 Full KV reference (pending final table export)',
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
        deltaNote:
          'With replay: 0.728 vs H2O-Q4+Replay 0.641 (+8.7 pp) and CF-Phase 0.706 (+2.2 pp); drops 44 B/slot phase metadata for ~7% more standard-layer slots',
        hero: true,
      },
      {
        id: 'cf_phase',
        method: 'CF-Phase',
        regime: 'Context Folding + Replay',
        primaryMetric: 0.706,
        ppl: null,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: 'Fits two document-only parameters frozen before questions; phase metadata costs 44 B/slot',
      },
      {
        id: 'h2o_q4_replay',
        method: 'H2O-Q4+Replay',
        regime: 'Strict-Byte Control',
        primaryMetric: 0.641,
        ppl: null,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: 'Matched 4-bit RHT-Q4 eviction plus byte-counted replay log under the same 15% cap',
      },
      {
        id: 'cf_count_realloc_nr',
        method: 'CF-Count-Realloc (no replay)',
        regime: 'Context Folding · No Replay',
        primaryMetric: 0.502,
        ppl: null,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote:
          '+12.3 pp vs H2O-Q4 (no replay); across four validation documents, count-only readout achieved 88.7% of CF-Phase output-L2 reduction over log n',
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
    tabLabel: 'Qwen2.5-3B · 16K Core (8x)',
    title: 'Qwen2.5-3B-Instruct · 16K Core (12.5% = 8x Cap)',
    model: 'Qwen2.5-3B-Instruct (GQA 8:1)',
    contextLabel: '16K context',
    budgetLabel: '12.5% per-session cap (8x)',
    sampleCount: 64,
    provisional: true,
    lockStatus: 'Provisional · 6/8 reported',
    metricHeader: 'M4C',
    showPplColumn: false,
    note: 'Provisional Qwen2.5-3B-Instruct 16K Core · 12.5% (8x) cap · 64 items/task · 6/8 cells reported; CF-Count-Realloc (with replay and H5 without replay) and matched H2O-Q4+Replay are pending.',
    rows: [
      {
        id: 'full_kv',
        method: 'Full KV reference',
        regime: 'Full KV · O(L)',
        primaryMetric: 0.781,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: 'Uncompressed BF16 Full KV reference',
        oracle: true,
      },
      {
        id: 'cf_count_realloc',
        method: 'CF-Count-Realloc',
        regime: 'Context Folding + Replay',
        primaryMetric: null,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: 'Count-only reallocation (~7% more standard-layer slots inside 8x cap)',
        tbdLabel: 'Pending final confirmatory run',
      },
      {
        id: 'cf_phase',
        method: 'CF-Phase',
        regime: 'Context Folding + Replay',
        primaryMetric: 0.685,
        tasks: { sNiah: 0.922, mkNiah: null, fweAgg: null, qa: null },
        deltaNote:
          'With replay 0.685 vs H2O-Q4 without replay 0.349 (+33.6 pp); matched H2O-Q4+Replay and CF-Count-Realloc pending (87.7% of Full KV, s_niah 0.922)',
      },
      {
        id: 'cf_count_fixed44',
        method: 'CF-Count (fixed 44 B/slot)',
        regime: 'Context Folding + Replay',
        primaryMetric: 0.663,
        tasks: { sNiah: 0.953, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: 'Fixed 44 B/slot metadata budget; s_niah 0.953',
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
        deltaNote:
          'Survivor certificates plus 18 B/head value residuals (CF-Witness -> CF-Witness+Val shifts 16K Core 0.663 -> 0.644, -1.9 pp)',
      },
      {
        id: 'cf_count_realloc_nr',
        method: 'CF-Count-Realloc (no replay, H5)',
        regime: 'Context Folding · No Replay',
        primaryMetric: null,
        tasks: { sNiah: null, mkNiah: null, fweAgg: null, qa: null },
        deltaNote: 'H5 no-replay confirmatory comparison at 16K Core (12.5% cap)',
        tbdLabel: 'Pending final confirmatory run',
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
    tabLabel: 'Qwen2.5-3B · 16K RULER-6 (8x)',
    title: 'Qwen2.5-3B-Instruct · 16K RULER-6 (12.5% = 8x Cap)',
    model: 'Qwen2.5-3B-Instruct (GQA 8:1)',
    contextLabel: '16K context',
    budgetLabel: '12.5% per-session cap (8x)',
    sampleCount: 64,
    provisional: true,
    lockStatus: 'Provisional · 4/5 compressed',
    metricHeader: 'RULER-6 Mean',
    showPplColumn: false,
    note: 'Provisional Qwen2.5-3B-Instruct 16K RULER-6 · 12.5% (8x) cap · 64 items/task · 4/5 compressed arms reported plus Full KV reference; H6 compares CF-Count-Realloc against KeyDiff (pending).',
    rows: [
      {
        id: 'full_kv',
        method: 'Full KV reference',
        regime: 'Full KV · O(L)',
        primaryMetric: 0.639,
        deltaNote: 'Uncompressed BF16 Full KV reference',
        oracle: true,
      },
      {
        id: 'cf_witness_val',
        method: 'CF-Witness+Val',
        regime: 'Context Folding Ext.',
        primaryMetric: 0.531,
        deltaNote:
          'CF-Witness -> CF-Witness+Val shifts RULER-6 mean 0.508 -> 0.531 (+2.3 pp); 83.1% of Full KV, +4.1 pp vs H2O-Q4+Replay',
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
        regime: 'Context Folding + Replay',
        primaryMetric: null,
        deltaNote: 'H6 compares CF-Count-Realloc against KeyDiff on 16K RULER-6',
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
        deltaNote: 'Key-diversity eviction baseline at matched 8x cap (H6 comparator for CF-Count-Realloc)',
      },
    ],
  },
  {
    id: 'smollm2_1_7b_4k',
    tabLabel: 'SmolLM2-1.7B · 4K Core',
    title: 'SmolLM2-1.7B-Instruct · 4K Core (15% Cap)',
    model: 'SmolLM2-1.7B-Instruct (Full MHA)',
    contextLabel: '4K context',
    budgetLabel: '15% per-session cap',
    sampleCount: 64,
    provisional: false,
    lockStatus: 'Complete cell · 64/task',
    metricHeader: 'M4C',
    showPplColumn: false,
    note: 'SmolLM2-1.7B-Instruct (Full MHA) · 64 items/task · 15% per-session cap · Near-tie between CF-Count-Realloc (0.469) and H2O-Q4+Replay (0.470); PPL (lower is better) measured without replay.',
    rows: [
      {
        id: 'full_kv',
        method: 'Full KV reference',
        regime: 'Full KV · O(L)',
        primaryMetric: 0.485,
        deltaNote: 'Uncompressed BF16 Full KV reference (Full MHA)',
        oracle: true,
      },
      {
        id: 'cf_count_realloc',
        method: 'CF-Count-Realloc',
        regime: 'Context Folding + Replay',
        primaryMetric: 0.469,
        deltaNote:
          'Near-tie with H2O-Q4+Replay (0.469 vs 0.470; 96.7% of Full KV); -0.22 lower PPL (without replay), +35.4 pp vs KeyDiff',
      },
      {
        id: 'h2o_q4_replay',
        method: 'H2O-Q4+Replay',
        regime: 'Strict-Byte Control',
        primaryMetric: 0.47,
        deltaNote:
          'Near-tie with CF-Count-Realloc (0.470 vs 0.469); +0.22 higher PPL (measured without replay)',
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
  eyebrow: 'PROVISIONAL ARCHITECTURAL TRADEOFF · 16K CORE VS RULER-6',
  title: 'Descriptive 16K shift between CF-Witness and CF-Witness+Val',
  body: 'Under the provisional 12.5% (8x) per-session cap, moving from CF-Witness to CF-Witness+Val (adding 18 B/head value residuals) shifts 16K Core M4C from 0.663 to 0.644 (-1.9 pp) and shifts the 16K RULER-6 six-task mean from 0.508 to 0.531 (+2.3 pp). Both arms sit inside the same configured cap; H6 compares CF-Count-Realloc against KeyDiff on RULER-6 once the pending arm completes.',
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
  systemName: 'Section 5.4 · Pure-CF ERNIE-5.5',
  hardware: '4x DGX Spark (TP=4)',
  model: 'ERNIE-5.5',
  buildRef: 'ea91082',
  priorBuildRef: 'dd0a1f7',
  scopeBadge: 'Internal Smoke Test (ea91082) · Matched 15-Minute Pure-CF Table 4 Refresh Pending',
  summary:
    'This is a hardware check: the folding code on its own, running a large real model (ERNIE-5.5) across four machines. The plate keeps three things apart: how the system was set up, early pass/fail probes, and speed benchmarks that are still pending.',
  configuredArchitecture: [
    {
      id: 'cluster_topology',
      label: 'Cluster & Build',
      value: '4x DGX Spark · TP=4 · ea91082',
      detail: 'Tensor-parallel ERNIE-5.5 smoke build with calibration disabled and archived MLA rows restored',
    },
    {
      id: 'configured_cap',
      label: 'Configured Concurrency & Cap',
      value: 'S=16 · CAP=262K',
      detail: 'Configured slot ceiling and aggregate KV capacity (process overhead, snapshots, scratch, and peak VRAM tracked separately)',
    },
    {
      id: 'recovery_archive',
      label: 'Striped Recovery Archive',
      value: '128K tokens',
      detail: 'TP-striped recovery archive configured across 4 ranks; 128K full recall remains unverified',
    },
  ] as readonly ProductionMetricItem[],
  smokeProbes: [
    {
      id: 'ram_headroom',
      label: 'Free RAM / Rank (Smoke)',
      value: '20.9 to 23.5 GiB',
      detail: 'Observed free memory per TP=4 rank during ea91082 internal smoke runs',
    },
    {
      id: 'correctness_probes',
      label: 'Internal Smoke Probes',
      value: 'Reported 5/5',
      detail: 'Reported 5/5 on 64K Copy-on-Write (CoW) and 123K NIAH probes (internal smoke check, not a throughput benchmark)',
    },
  ] as readonly ProductionMetricItem[],
  priorBaselineNote:
    'Earlier build dd0a1f7 trailed stock end-to-end throughput across Table 4 cells. Matched 15-minute pure-CF Table 4 runs will isolate pure Context Folding from general MLA/mHC engine gains.',
  table4Slots: [
    {
      id: 'decode_window_throughput',
      label: 'Decode-window tok/s',
      value: null,
      detail: 'Matched 15-minute pure-CF TP=4 decode-window throughput (excluding general MLA/mHC engine gains)',
      tbdLabel: 'TBD (Table 4 refresh)',
    },
    {
      id: 'end_to_end_throughput',
      label: 'End-to-end tok/s',
      value: null,
      detail: 'Matched 15-minute prefill + decode throughput under pure Context Folding (earlier build dd0a1f7 trailed stock)',
      tbdLabel: 'TBD (Table 4 refresh)',
    },
    {
      id: 'ttft',
      label: 'TTFT',
      value: null,
      detail: 'Matched time-to-first-token across Table 4 cells under pure Context Folding',
      tbdLabel: 'TBD (Table 4 refresh)',
    },
    {
      id: 'archive_coverage',
      label: 'Archive coverage',
      value: null,
      detail: 'Measured striped recovery archive coverage across the 15-minute workload',
      tbdLabel: 'TBD (Table 4 refresh)',
    },
    {
      id: 'hits_trials',
      label: 'Hits / trials',
      value: null,
      detail: 'Measured recovery replay hits over total trials on matched Table 4 probes',
      tbdLabel: 'TBD (Table 4 refresh)',
    },
  ] as readonly ProductionMetricItem[],
} as const;

export function formatConfirmatoryScore(value: number | null): string {
  if (value === null) return 'TBD';
  return value.toFixed(3);
}
