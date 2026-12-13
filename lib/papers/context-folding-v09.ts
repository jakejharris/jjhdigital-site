import { site } from '@/lib/site';

/**
 * Single source of truth for the Context Folding locked confirmatory draft:
 * - Locked title, author/publisher/ORCID identity, and release artifact link slots
 * - Locked 18/18-shard confirmatory N=64 tables (hardware matched within cells; configured per-session cap)
 * - Descriptive locked 16K Core vs RULER-6 tradeoff summary
 * - Locked pure-CF ERNIE-5.5 matched 3-wave benchmark (ea91082) vs stock BF16
 *
 * Dropping a published URL into RELEASE_LINKS immediately upgrades the header
 * and method references from muted "Forthcoming" labels to live external links.
 */

export const PAPER_TITLE = 'Context Folding Compresses KV Caches';
export const PAPER_SHORT_TITLE = 'Context Folding';
export const PAPER_SUBTITLE = 'Context Folding Compresses KV Caches';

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
  'Locked confirmatory results (18/18 shards, 64 items per task) and locked pure-CF ERNIE-5.5 matched benchmarks (ea91082). Release PDF, DOI, arXiv, and code archive links are forthcoming.';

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
    label: 'arXiv (cs.LG)',
    forthcomingLabel: 'arXiv cs.LG (forthcoming)',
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
  /** Optional per-task scores for locked breakdown checks. */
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
  'All four confirmatory suites (64 test items per task, 18/18 shards) are complete and locked. They compare Context Folding with other ways of saving memory at 4K and 16K context lengths, counting the notes, their bookkeeping, and the re-read index inside the same memory cap.';

export const CONFIRMATORY_PROTOCOL_SUMMARY =
  'Protocol: 64 items/task, 18/18 shards locked, hardware matched within cells. Each per-session cap covers KV, scales, metadata, statistics, and replay log; covering L tokens costs 3L + 16 log bytes, O(L), and a fixed-size ring drops older coverage. Process overhead, snapshots, scratch, and peak VRAM are separate. Layer 0 BF16, later leaders Q4. M4C = equal average of Needle EM, Overflow EM, aggregation F1, and exact QA containment. PPL (lower is better) is measured without replay. Holm-Bonferroni correction spans prespecified (hash-frozen) family H1-H6 (100,000 paired bootstrap resamples).';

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
    lockStatus: 'Locked · 18/18 shards · N=64/task',
    metricHeader: 'M4C',
    showPplColumn: true,
    note: 'Qwen2.5-3B-Instruct · 64 items/task · 15% per-session cap · Exact QA containment M4C. H2 shows a nominal gain for CF-Count-Realloc over H2O-Q4+Replay (+5.17 pp [+0.57, +9.73], p_raw=0.0360, p_holm=0.1102; not Holm-significant across H1-H6).',
    rows: [
      {
        id: 'full_kv',
        method: 'Full KV (100% BF16)',
        regime: 'Full KV · O(L)',
        primaryMetric: 0.893,
        ppl: 7.26,
        tasks: { sNiah: 0.953, mkNiah: 0.953, fweAgg: 0.871, qa: 0.797 },
        deltaNote: 'Uncompressed BF16 Full KV reference (Needle 0.953, Overflow 0.953, FWE 0.871, QA 0.797)',
        oracle: true,
      },
      {
        id: 'cf_count_realloc',
        method: 'CF-Count-Realloc (default)',
        regime: 'Context Folding + Replay',
        primaryMetric: 0.788,
        ppl: 7.37,
        tasks: { sNiah: 0.953, mkNiah: 0.625, fweAgg: 0.777, qa: 0.797 },
        deltaNote:
          'H2 vs H2O-Q4+Replay: +5.17 pp [+0.57, +9.73], p_raw=0.0360, p_holm=0.1102 (nominal p < 0.05, 95% CI > 0; not Holm-significant across H1-H6); FWE 0.777 vs 0.523',
        hero: true,
      },
      {
        id: 'cf_witness_val',
        method: 'CF-Witness+Val (L0 18 B res.)',
        regime: 'Context Folding Ext.',
        primaryMetric: 0.752,
        ppl: 7.38,
        tasks: { sNiah: 0.938, mkNiah: 0.578, fweAgg: 0.744, qa: 0.75 },
        deltaNote:
          'S3 vs CF-Count-Realloc: -3.55 pp [-6.73, -0.48], p_raw=0.0276 (Layer-0 18 B/head value residuals)',
      },
      {
        id: 'h2o_q4_replay',
        method: 'H2O-Q4 + Replay',
        regime: 'Strict-Byte Control',
        primaryMetric: 0.736,
        ppl: 7.38,
        tasks: { sNiah: 0.953, mkNiah: 0.672, fweAgg: 0.523, qa: 0.797 },
        deltaNote: 'Matched 4-bit RHT-Q4 eviction plus byte-counted replay log under the same 15% cap',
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
    provisional: false,
    lockStatus: 'Locked · 18/18 shards · N=64/task',
    metricHeader: 'M4C',
    showPplColumn: true,
    note: 'Qwen2.5-3B-Instruct 16K Core · 12.5% (8x) cap · 64 items/task · H5 (no replay) is Holm-significant (+17.86 pp, p_holm=0.00006); H1 (+6.11 pp, p_raw=0.0276, p_holm=0.1102) is nominal p < 0.05 with 95% CI > 0; H4 gate keeps CF-Count-Realloc over CF-Phase.',
    rows: [
      {
        id: 'full_kv',
        method: 'Full KV (100% BF16)',
        regime: 'Full KV · O(L)',
        primaryMetric: 0.843,
        ppl: 7.86,
        tasks: { sNiah: 0.922, mkNiah: 0.859, fweAgg: 0.887, qa: 0.703 },
        deltaNote: 'Uncompressed BF16 Full KV reference (Needle 0.922, Overflow 0.859, FWE 0.887, QA 0.703)',
        oracle: true,
      },
      {
        id: 'cf_phase',
        method: 'CF-Phase (4-band extension)',
        regime: 'Context Folding Ext.',
        primaryMetric: 0.728,
        ppl: 7.99,
        tasks: { sNiah: 0.922, mkNiah: 0.594, fweAgg: 0.817, qa: 0.578 },
        deltaNote:
          'H4 vs CF-Count-Realloc: +4.06 pp [-0.03, +8.18], p_raw=0.0576, p_holm=0.1153; summed wall_sec gate 2.02x (256 solo GB10 pairs), median gen TTFT 86.39s vs 41.99s (2.06x, excl. 64 zero-TTFT PPL rows) -> KEEP_COUNT_REALLOC',
      },
      {
        id: 'cf_witness',
        method: 'CF-Witness (L0 0 B cert.)',
        regime: 'Context Folding Ext.',
        primaryMetric: 0.704,
        ppl: 7.97,
        tasks: { sNiah: 0.922, mkNiah: 0.5, fweAgg: 0.846, qa: 0.547 },
        deltaNote:
          'S1 vs CF-Count-Realloc: +1.67 pp [-2.24, +5.57], p_raw=0.416 (Layer-0 reciprocal-neighbor survivor certificates)',
      },
      {
        id: 'cf_count_fixed44',
        method: 'CF-Count (fixed 44 B control)',
        regime: 'Context Folding + Replay',
        primaryMetric: 0.7,
        ppl: 7.99,
        tasks: { sNiah: 0.953, mkNiah: 0.484, fweAgg: 0.817, qa: 0.547 },
        deltaNote: 'Fixed 44 B/slot metadata budget control (Needle 0.953, FWE 0.817, QA 0.547)',
      },
      {
        id: 'cf_witness_val',
        method: 'CF-Witness+Val (L0 18 B res.)',
        regime: 'Context Folding Ext.',
        primaryMetric: 0.691,
        ppl: 7.97,
        tasks: { sNiah: 0.922, mkNiah: 0.484, fweAgg: 0.825, qa: 0.531 },
        deltaNote:
          'S2 vs CF-Witness: -1.32 pp [-5.23, +2.59], p_raw=0.512 (adds 18 B/head value residuals; leads 16K RULER-6 at 0.531)',
      },
      {
        id: 'cf_count_realloc',
        method: 'CF-Count-Realloc (default)',
        regime: 'Context Folding + Replay',
        primaryMetric: 0.687,
        ppl: 7.97,
        tasks: { sNiah: 0.969, mkNiah: 0.469, fweAgg: 0.795, qa: 0.516 },
        deltaNote:
          'H1 vs H2O-Q4+Replay: +6.11 pp [+0.86, +11.35], p_raw=0.0276, p_holm=0.1102 (nominal p < 0.05, 95% CI > 0; not Holm-significant); Needle 0.969; kept as default by H4 gate',
        hero: true,
      },
      {
        id: 'h2o_q4_replay',
        method: 'H2O-Q4 + Replay',
        regime: 'Strict-Byte Control',
        primaryMetric: 0.626,
        ppl: 7.93,
        tasks: { sNiah: 0.859, mkNiah: 0.531, fweAgg: 0.598, qa: 0.516 },
        deltaNote: 'Matched 4-bit RHT-Q4 eviction plus byte-counted replay log under the same 12.5% (8x) cap',
      },
      {
        id: 'cf_count_realloc_nr',
        method: 'CF-Count-Realloc (no replay)',
        regime: 'Context Folding · No Replay',
        primaryMetric: 0.547,
        ppl: 7.97,
        tasks: { sNiah: 0.359, mkNiah: 0.5, fweAgg: 0.844, qa: 0.484 },
        deltaNote:
          'H5 vs H2O-Q4 (no replay): +17.86 pp [+12.10, +23.66], p_raw=0.00001, p_holm=0.00006 (Holm-Bonferroni significant)',
      },
      {
        id: 'h2o_q4_nr',
        method: 'H2O-Q4 (no replay)',
        regime: 'Strict-Byte Control',
        primaryMetric: 0.368,
        ppl: 7.92,
        tasks: { sNiah: 0.016, mkNiah: 0.484, fweAgg: 0.645, qa: 0.328 },
        deltaNote: '4-bit RHT-Q4 eviction control without folding or replay (H5 comparator)',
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
    provisional: false,
    lockStatus: 'Locked · 18/18 shards · N=64/task',
    metricHeader: 'RULER-6 Mean',
    showPplColumn: false,
    note: 'Qwen2.5-3B-Instruct 16K RULER-6 · 12.5% (8x) cap · 64 items/task · H6 is Holm-significant (replay-enabled CF-Count-Realloc 0.503 vs replay-free KeyDiff 0.370, +13.24 pp, p_holm=0.00006); secondary highlight S4 shows CF-Witness+Val leading at 0.531 (83.1% of Full KV).',
    rows: [
      {
        id: 'full_kv',
        method: 'Full KV (100% BF16)',
        regime: 'Full KV · O(L)',
        primaryMetric: 0.639,
        deltaNote: 'Uncompressed BF16 Full KV reference across six 16K RULER tasks',
        oracle: true,
      },
      {
        id: 'cf_witness_val',
        method: 'CF-Witness+Val (L0 18 B res.)',
        regime: 'Context Folding Ext.',
        primaryMetric: 0.531,
        deltaNote:
          'Leads 16K RULER-6 at 83.1% of Full KV (0.639); S4 vs H2O-Q4+Replay: +4.09 pp [+0.68, +7.50], p=0.020; +16.1 pp vs KeyDiff (0.370)',
        hero: true,
      },
      {
        id: 'cf_witness',
        method: 'CF-Witness (L0 0 B cert.)',
        regime: 'Context Folding Ext.',
        primaryMetric: 0.508,
        deltaNote: 'Layer-0 reciprocal-neighbor survivor certificates (+1.8 pp vs H2O-Q4+Replay)',
      },
      {
        id: 'cf_count_realloc',
        method: 'CF-Count-Realloc (default)',
        regime: 'Context Folding + Replay',
        primaryMetric: 0.503,
        deltaNote:
          'H6 vs replay-free KeyDiff: +13.24 pp [+9.75, +16.75], p_raw=0.00001, p_holm=0.00006 (Holm-Bonferroni significant; replay-enabled CF vs replay-free eviction)',
      },
      {
        id: 'h2o_q4_replay',
        method: 'H2O-Q4 + Replay',
        regime: 'Strict-Byte Control',
        primaryMetric: 0.49,
        deltaNote: 'Matched 4-bit RHT-Q4 eviction plus byte-counted replay at 12.5% (8x) cap',
      },
      {
        id: 'keydiff',
        method: 'KeyDiff (BF16)',
        regime: 'Baseline',
        primaryMetric: 0.37,
        deltaNote: 'Replay-free key-diversity eviction baseline at matched 8x cap (H6 comparator for replay-enabled CF-Count-Realloc)',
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
    lockStatus: 'Locked · 18/18 shards · N=64/task',
    metricHeader: 'M4C',
    showPplColumn: true,
    note: 'SmolLM2-1.7B-Instruct (Full MHA) · 64 items/task · 15% per-session cap · H3 is an honest tie between CF-Count-Realloc (0.572) and H2O-Q4+Replay (0.572; +0.05 pp [-5.08, +5.14], p_holm=0.9892); CF-Count-Realloc reaches ~96.8% of Full KV (0.591), wins 3/4 tasks, and lowers PPL by -0.23 (from unrounded means).',
    rows: [
      {
        id: 'full_kv',
        method: 'Full KV (100% BF16)',
        regime: 'Full KV · O(L)',
        primaryMetric: 0.591,
        ppl: 7.65,
        tasks: { sNiah: 1.0, mkNiah: 0.359, fweAgg: 0.427, qa: 0.578 },
        deltaNote: 'Uncompressed BF16 Full KV reference (Full MHA)',
        oracle: true,
      },
      {
        id: 'cf_count_realloc',
        method: 'CF-Count-Realloc (default)',
        regime: 'Context Folding + Replay',
        primaryMetric: 0.572,
        ppl: 7.77,
        tasks: { sNiah: 0.969, mkNiah: 0.406, fweAgg: 0.336, qa: 0.578 },
        deltaNote:
          'H3 honest tie vs H2O-Q4+Replay: +0.05 pp [-5.08, +5.14], p_holm=0.9892; ~96.8% of Full KV (0.591); wins 3/4 tasks + -0.23 lower PPL (7.77 vs 7.99, unrounded delta)',
      },
      {
        id: 'h2o_q4_replay',
        method: 'H2O-Q4 + Replay',
        regime: 'Strict-Byte Control',
        primaryMetric: 0.572,
        ppl: 7.99,
        tasks: { sNiah: 0.906, mkNiah: 0.516, fweAgg: 0.303, qa: 0.562 },
        deltaNote:
          'Honest tie with CF-Count-Realloc (0.572 vs 0.572, H3 p_holm=0.9892); leads Overflow (0.516 vs 0.406) with +0.22 higher PPL',
      },
    ],
  },
];

export const CORE_VS_RULER_TRADEOFF = {
  eyebrow: 'LOCKED ARCHITECTURAL TRADEOFF · 16K CORE VS RULER-6',
  title: 'Descriptive 16K shift between CF-Witness, CF-Witness+Val, and CF-Count-Realloc',
  body: 'Under the locked 12.5% (8x) per-session cap, moving from CF-Witness to CF-Witness+Val (adding 18 B/head Layer-0 value residuals) shifts 16K Core M4C from 0.704 to 0.691 (S2: -1.32 pp [-5.23, +2.59], p_raw=0.512) while raising the 16K RULER-6 mean from 0.508 to 0.531 (+2.3 pp; 83.1% of Full KV 0.639; S4: +4.09 pp [+0.68, +7.50], p=0.020 vs H2O-Q4+Replay 0.490, +16.1 pp vs replay-free KeyDiff 0.370). Meanwhile replay-enabled CF-Count-Realloc clears H6 against replay-free KeyDiff on RULER-6 (0.503 vs 0.370, +13.24 pp, p_holm=0.00006) and remains the default over CF-Phase (0.728, +4.06 pp, p_raw=0.0576, 2.02x summed wall_sec gate) under KEEP_COUNT_REALLOC.',
} as const;

export type ProductionMetricItem = {
  id: string;
  label: string;
  value: string | null;
  detail: string;
  tbdLabel?: string;
};

export type ErnieMatchedWaveRow = {
  id: string;
  wave: string;
  decWinCf: string;
  decWinCompare: string;
  e2eCf: string;
  e2eCompare: string;
  sumCf: string;
  sumCompare: string;
  ttftP50: string;
  needles: string;
  needlesCompare: string;
  freeRam: string;
  freeRamCompare: string;
  highlight?: boolean;
};

export const PRODUCTION_CASE_STUDY = {
  id: 'cf_ernie_unified',
  systemName: 'Section 5.4 · Pure-CF ERNIE-5.5',
  hardware: '4x DGX Spark (TP=4)',
  model: 'ERNIE-5.5-Flash-Preview',
  modelUrl: 'https://huggingface.co/baidu/ERNIE-5.5-Flash-Preview',
  buildRef: 'ea91082',
  priorBuildRef: 'dd0a1f7',
  scopeBadge: 'Locked Pure-CF Matched Benchmark (ea91082) · S=16 / CAP=262K · Zero MLA/mHC Engine Speedups Mixed In',
  summary:
    'This is a hardware check: the folding code on its own, running a large real model (ERNIE-5.5) across four machines. The plate keeps three things apart: how the system was set up, the short verbatim recall check, and matched throughput and recall benchmarks against standard BF16.',
  configuredArchitecture: [
    {
      id: 'cluster_topology',
      label: 'Cluster & Build',
      value: '4x DGX Spark · TP=4 · ea91082',
      detail: 'Pure-CF ERNIE-5.5 build with TP_SHARD_COMPACT=1 and zero general MLA/mHC engine speedups mixed in',
    },
    {
      id: 'configured_cap',
      label: 'Configured Concurrency & Cap',
      value: 'S=16 · CAP=262K',
      detail: 'Configured slot ceiling and per-session KV capacity: 262,144 vs. 40,960 tokens (6.4x vs. Stock BF16 at S=16; process overhead, snapshots, scratch, and peak VRAM tracked separately)',
    },
    {
      id: 'recovery_archive',
      label: 'Striped Recovery Archive',
      value: '128K tokens',
      detail: 'TP-striped 128K host archive inside a 2 GiB/Spark guard (recovery stops at 128K even at 262K configured context; MTP=5, REUSE=1, live digest verification)',
    },
  ] as readonly ProductionMetricItem[],
  shortSuiteHighlights: [
    {
      id: 'short_suite_recall',
      label: 'Short Suite Verbatim Recall',
      value: '30/30 (100%)',
      detail: 'Every verbatim needle and multi-fact probe passed across 8K/16K/32K NIAH, 16K 5-fact, and 15K C=1/4/16 waves',
    },
    {
      id: 'ram_headroom',
      label: 'Post-Wave Rank-0 MemAvailable',
      value: '21.11 to 21.39 GiB',
      detail: 'Measured rank-0 MemAvailable directly: 21.39 GiB at 15K C=16 (vs 19.95 GiB dd0a1f7, 16.77 GiB Stock BF16 after an extra C=8 wave), 21.24 GiB at 32K C=4, and 21.11 GiB at 64K C=4',
    },
  ] as readonly ProductionMetricItem[],
  matchedWavesNote:
    'Pure-CF ea91082 (S=16 / CAP=262K, 128K striped archive, TP_SHARD_COMPACT=1) matched head-to-head against Stock BF16 with zero general MLA/mHC engine speedups mixed in. At 15K-32K, TTFT is +12-15% higher under folding. At 64K C=4, both arms returned 1/4 visible hits; unequal completion lengths (512 vs 460 tokens over 69.69 vs 66.41 s) and one wave per arm preclude an E2E speed ranking, while decode-window throughput rises +22.7%. Post-wave rank-0 MemAvailable is reported directly rather than as a cross-arm consumption delta (Stock BF16 ran an extra C=8 wave before 15K C=16).',
  matchedWaves: [
    {
      id: 'wave_15k_c16',
      wave: '15K · C=16',
      decWinCf: '47.90',
      decWinCompare: 'vs BF16 49.55',
      e2eCf: '26.50',
      e2eCompare: 'vs BF16 27.61',
      sumCf: '187.00',
      sumCompare: '+10.6% vs 169.06',
      ttftP50: '64.70s',
      needles: '16/16',
      needlesCompare: '100% verbatim',
      freeRam: '21.39 GiB',
      freeRamCompare: 'rank-0 MemAvail (BF16 16.77 GiB)',
    },
    {
      id: 'wave_32k_c4',
      wave: '32K · C=4',
      decWinCf: '57.51',
      decWinCompare: '+19.9% vs 47.98',
      e2eCf: '14.02',
      e2eCompare: 'vs BF16 14.76',
      sumCf: '119.42',
      sumCompare: '+29.1% vs 92.48',
      ttftP50: '31.70s',
      needles: '3/4',
      needlesCompare: '> BF16 2/4',
      freeRam: '21.24 GiB',
      freeRamCompare: 'per rank after wave',
    },
    {
      id: 'wave_64k_c4',
      wave: '64K · C=4',
      decWinCf: '38.44',
      decWinCompare: '+22.7% vs 31.34',
      e2eCf: '7.35',
      e2eCompare: 'vs 6.93 (no E2E ranking; 512 vs 460 tok)',
      sumCf: '92.77',
      sumCompare: '+35.5% vs 68.45',
      ttftP50: '63.06s',
      needles: '1/4',
      needlesCompare: '= BF16 1/4 parity',
      freeRam: '21.11 GiB',
      freeRamCompare: 'per rank after wave',
    },
  ] as readonly ErnieMatchedWaveRow[],
} as const;

export function formatConfirmatoryScore(value: number | null): string {
  if (value === null) return 'TBD';
  return value.toFixed(3);
}
