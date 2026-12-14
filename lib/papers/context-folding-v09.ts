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
export const PAPER_DEFINITION =
  'Context Folding compresses KV caches without retraining by combining real-token exemplars, calibrated integer counts and bounded verbatim replay under one strict byte cap per session.';

export const PAPER_AUTHOR = {
  name: site.founder.name,
  publisher: 'JJH Digital',
  affiliation: 'JJH Digital',
  orcidId: '0009-0004-4292-7223',
  orcidUrl: site.founder.orcidUrl,
} as const;

export const PAPER_PDF_URL: string | null =
  'https://zenodo.org/records/25174623/preview/context-folding.pdf';
export const ZENODO_DOI_URL: string | null = 'https://doi.org/10.5281/zenodo.25174623';
export const ARXIV_URL: string | null = null;
export const CODE_REPO_URL: string | null = 'https://github.com/jakejharris/context-folding';

export const RELEASE_STATUS =
  'Published research monograph with locked confirmatory results (18/18 shards, 64 items per task), locked pure-CF ERNIE-5.5 matched benchmarks (ea91082), Zenodo PDF and DOI archive, and open evaluation repository.';

export const PAPER_LICENSES = {
  code: {
    label: 'PolyForm Noncommercial 1.0.0 + Commercial License',
    shortLabel: 'PolyForm Noncommercial 1.0.0',
    detail: `Code and reference harness. Commercial licensing inquiries: ${site.email}.`,
    url: 'https://polyformproject.org/licenses/noncommercial/1.0.0',
  },
  commercial: {
    label: 'Commercial License',
    detail: `Commercial licensing inquiries: ${site.email}.`,
    url: `mailto:${site.email}`,
  },
  manuscript: {
    label: 'CC BY 4.0',
    detail: 'Manuscript, text, and figures (Creative Commons Attribution 4.0 International).',
    url: 'https://creativecommons.org/licenses/by/4.0/',
  },
} as const;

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
  pointId?: string;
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
  datasetKey?: string;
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
  'Our hypothesis was that preserving both repetition and rare details could push the query-blind memory-quality Pareto frontier. We froze six tests (H1-H6) before evaluation. At 16K, folding cleared Holm correction both without replay against H2O-Q4 (H5) and with replay against replay-free KeyDiff (H6).';

export const CONFIRMATORY_PROTOCOL_SUMMARY =
  'We compared identical items in a minimal Python reference harness with hardware matched within each cell. All 18/18 shards are locked at 64 items per task. M4C averages Needle exact match, Overflow exact match, aggregation F1 and exact QA containment equally. Lower PPL is better. We measured it without replay.';

export const CONFIRMATORY_STATISTICS =
  'Pointwise 95% intervals use 100,000 paired stratified bootstrap resamples. Two-sided sign-flip tests use 100,000 draws on paired items. Holm-Bonferroni correction covers the six hash-frozen tests H1-H6 at familywise alpha = 0.05. The Needle comparison with Full KV and the Witness contrasts are exploratory.';

export const CONFIRMATORY_N64_TABLES: readonly ConfirmatoryTable[] = [
  {
    id: 'qwen2_5_3b_4k',
    datasetKey: 'qwen2_5_3b_4k_confirm',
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
    note: 'With equal replay allowances, CF-Count-Realloc led H2O-Q4+Replay by a nominal 5.17 pp on M4C (H2). The largest gain came from counting frequent words.',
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
    datasetKey: 'qwen2_5_3b_16k_confirm',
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
    note: 'Without replay, CF-Count-Realloc gained 17.86 pp over H2O-Q4 (H5). Removing the log freed bytes for extra slots. With replay, the default found 62 of 64 needles, three more than Full KV.',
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
        pointId: 'cf_count_fixed',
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
        pointId: 'cf_count_realloc_noreplay',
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
        pointId: 'h2o_q4_noreplay',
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
    note: 'CF-Count-Realloc with replay gained 13.24 pp over replay-free KeyDiff (H6). Among compressed methods, CF-Witness+Val scored highest at 0.531, or 83.1% of Full KV.',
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
    datasetKey: 'smollm2_1_7b_4k_confirm',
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
    note: 'Without retuning, CF-Count-Realloc retained 96.8% of Full KV M4C on a second architecture. It tied H2O-Q4+Replay on M4C to three decimals (H3).',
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
          'H3 vs H2O-Q4+Replay, +0.05 pp [-5.08, +5.14], p_raw=0.9892, p_holm=0.9892 (inconclusive). Leads on 3/4 tasks, PPL lower by 0.23 (unrounded delta).',
      },
      {
        id: 'h2o_q4_replay',
        method: 'H2O-Q4 + Replay',
        regime: 'Strict-Byte Control',
        primaryMetric: 0.572,
        ppl: 7.99,
        tasks: { sNiah: 0.906, mkNiah: 0.516, fweAgg: 0.303, qa: 0.562 },
        deltaNote:
          'Matches CF-Count-Realloc to three decimals on M4C. Leads on Overflow (0.516 vs 0.406).',
      },
    ],
  },
];

export const CORE_VS_RULER_TRADEOFF = {
  eyebrow: 'Exploratory · 16K Core and RULER-6',
  title: 'What do 18 bytes per head buy?',
  body: 'At the same 12.5% cap, CF-Witness+Val trades Layer 0 slots for value residuals. Relative to CF-Witness, its RULER-6 mean rose from 0.508 to 0.531 (+2.3 pp) while Core M4C fell from 0.704 to 0.691 (S2, -1.32 pp). Against H2O-Q4+Replay, the RULER-6 gain was +4.09 pp (S4, unadjusted p=0.020).',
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
  decodeGains: '+39.0% at 15K, +19.9% at 32K and +22.7% at 64K.',
  configuredArchitecture: [
    {
      id: 'cluster_topology',
      label: 'Cluster & build',
      value: '4x DGX Spark · TP=4',
      detail: 'Build ea91082 uses TP-sharded compaction (TP_SHARD_COMPACT=1), MTP=5, REUSE=1 and live digest verification.',
    },
    {
      id: 'configured_cap',
      label: 'Configured capacity',
      value: 'S=16 · CAP=262K',
      detail: 'Each of 16 session slots has a configured ceiling of 262,144 tokens, up from 40,960 with stock BF16.',
    },
    {
      id: 'recovery_archive',
      label: 'Striped recovery archive',
      value: '128K tokens',
      detail: 'Four ranks share a host archive with a 2 GiB guard per Spark. Recovery covers up to 128K tokens.',
    },
  ] as readonly ProductionMetricItem[],
  shortSuiteHighlights: [
    {
      id: 'short_suite_recall',
      label: 'Short suite verbatim recall',
      value: '30/30 (100%)',
      detail: 'All 25 needle checks passed, including the 15K runs at C=1, 4 and 16. A single 16K response also returned all five requested fields.',
    },
  ] as readonly ProductionMetricItem[],
  matchedWavesNote:
    'At 15K-32K, end-to-end throughput including prefill trailed BF16 by 4-6% and median time to first token rose 12-15%. At 15K C=16, decode-window throughput fell 3.3%. At 64K C=4, both arms found 1/4 needles. One wave per arm with unequal completions (512 vs 460 tokens in 69.69 vs 66.41 s) leaves E2E unranked.',
  contractNote:
    'Online calibration was off (v2_calib=0). The engine matches raw token IDs at 32-bit absolute positions and restores compressed MLA and FP8 indexer rows from pinned host memory. The reference harness re-encodes tokens. BF16 ran an extra C=8 wave before 15K C=16.',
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
      needlesCompare: 'BF16 2/4',
    },
    {
      id: 'wave_64k_c4',
      wave: '64K · C=4',
      decWinCf: '38.44',
      decWinCompare: '+22.7% vs 31.34',
      e2eCf: '7.35',
      e2eCompare: 'vs 6.93 (unranked)',
      sumCf: '92.77',
      sumCompare: '+35.5% vs 68.45',
      ttftP50: '63.06s',
      needles: '1/4',
      needlesCompare: 'BF16 1/4',
    },
  ] as readonly ErnieMatchedWaveRow[],
} as const;

export function formatConfirmatoryScore(value: number | null): string {
  if (value === null) return 'TBD';
  return value.toFixed(3);
}
