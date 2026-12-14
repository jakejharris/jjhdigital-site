import type { Metadata } from 'next';
import { displayFont } from '@/app/fonts';
import EmailCopy from '@/components/EmailCopy';
import StudioButton from '@/components/StudioButton';
import {
  ExemplarFoldingAnim,
  KvMemoryWallAnim,
  SnapshotRestoreAnim,
  SparkCapacityAnim,
  VerbatimReplayAnim,
} from '@/components/papers/ConceptAnimations';
import ConfirmatoryLedger from '@/components/papers/ConfirmatoryLedger';
import Pareto3DClient from '@/components/papers/Pareto3DClient';
import {
  MODEL_LINKS,
  contextFoldingParetoData,
  groupLabel,
  percentOfFullKv,
  type ParetoDataset,
} from '@/lib/papers/context-folding-data';
import {
  CODE_REPO_URL,
  PAPER_AUTHOR,
  PAPER_LICENSES,
  PAPER_PDF_URL,
  PAPER_TITLE,
  PRODUCTION_CASE_STUDY,
  ZENODO_DOI_URL,
} from '@/lib/papers/context-folding-v09';
import { site } from '@/lib/site';
import {
  SITE_IDS,
  breadcrumbList,
  founderPersonNode,
  organizationNode,
  serializeJsonLd,
} from '@/lib/structured-data';

const pageTitle = `${PAPER_TITLE} | ${site.name}`;
const pageDescription =
  'Context Folding compresses the Qwen2.5-3B KV cache 8x at 16K without retraining. Explore six query-blind tests and four-Spark serving results for ERNIE-5.5.';
const pageUrl = `${site.url}/papers/context-folding`;

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: {
    canonical: pageUrl,
  },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    siteName: site.name,
    url: pageUrl,
    type: 'article',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    site: site.twitterHandle,
    creator: site.twitterHandle,
    title: pageTitle,
    description: pageDescription,
  },
};

const datasetEntries = Object.entries(contextFoldingParetoData.datasets);
const archiveDatasetEntries = datasetEntries.filter(
  ([, ds]) => ds.status !== 'confirmatory_locked',
);
const primaryCfv2Entries = archiveDatasetEntries.filter(([, ds]) =>
  ds.points.some((p) => p.id.startsWith('cf2_')),
);
const archivedCfv1Entries = archiveDatasetEntries.filter(
  ([, ds]) => !ds.points.some((p) => p.id.startsWith('cf2_')),
);

const CFV2_SECTION_META: Record<string, { title: string; note: string }> = {
  qwen2_5_3b: {
    title: 'Development baseline sweep: 4K (16 methods)',
    note: 'Development split · Qwen2.5-3B (GQA 8:1) · 16 methods · 24 items/task · Full KV 144.4 MiB.',
  },
  qwen2_5_3b_16k: {
    title: 'Development baseline sweep: 16K (12 methods)',
    note: 'Development split · Qwen2.5-3B (GQA 8:1) · 12 methods · 12 items/task · Full KV 576.5 MiB.',
  },
};

const CFV1_SECTION_TITLES: Record<string, string> = {
  qwen2_5_7b: 'Qwen2.5-7B · 4K (CFv1 scaling archive)',
  qwen2_5_7b_8k: 'Qwen2.5-7B · 8K (CFv1 scaling archive)',
  qwen2_5_7b_16k: 'Qwen2.5-7B · 16K (CFv1 scaling archive)',
  smollm2_1_7b: 'SmolLM2-1.7B · 4K (CFv1 scaling archive)',
  smollm2_1_7b_8k: 'SmolLM2-1.7B · 8K (CFv1 scaling archive)',
};

const BIBTEX_CITATION = `@techreport{harris2026contextfolding,
  title       = {Context Folding Compresses KV Caches},
  author      = {Harris, Jake},
  institution = {JJH Digital},
  year        = {2026},
  month       = dec,
  doi         = {10.5281/zenodo.25174623},
  url         = {https://doi.org/10.5281/zenodo.25174623}
}`;

function renderResultsTable(
  key: string,
  ds: ParetoDataset,
  headingText: string,
  noteText: string,
) {
  const isFullSha256 = /^[0-9a-f]{64}$/i.test(ds.splitDigest);
  return (
    <section
      key={key}
      className="paper-results paper-results-archived"
      aria-labelledby={`results-heading-${key}`}
    >
      <div className="paper-section-head">
        <h4 id={`results-heading-${key}`} className="paper-table-heading">
          {headingText}
        </h4>
        <p className="paper-section-note">{noteText}</p>
      </div>

      <div className="paper-table-scroll">
        <table className="paper-table" data-dataset={key}>
          <thead>
            <tr>
              <th scope="col">Method</th>
              <th scope="col">Class</th>
              <th scope="col" className="num">
                Comp.
              </th>
              <th scope="col" className="num">
                Retrieval
              </th>
              <th scope="col" className="num">
                Agg.
              </th>
              <th scope="col" className="num">
                Live KV
              </th>
              <th scope="col" className="num">
                Macro
              </th>
              <th scope="col" className="num">
                Long PPL ↓
              </th>
            </tr>
          </thead>
          <tbody>
            {ds.points.map((pt) => (
              <tr
                key={pt.id}
                data-method-id={pt.id}
                className={
                  pt.hero
                    ? 'is-hero-row'
                    : pt.group === 'oracle'
                      ? 'is-oracle-row'
                      : undefined
                }
              >
                <td>
                  <div className="table-method-name">{pt.name}</div>
                  <div className="table-method-note">{pt.note}</div>
                </td>
                <td className="table-group">{groupLabel(pt.group)}</td>
                <td className="num">{pt.comp.toFixed(2)}x</td>
                <td className="num">{pt.retr.toFixed(1)}%</td>
                <td className="num">{pt.agg.toFixed(1)}%</td>
                <td className="num">
                  {pt.memMib.toFixed(1)} MiB
                  <span className="table-sub-num">
                    {percentOfFullKv(pt.memMib, ds.fullKvMib)}
                  </span>
                </td>
                <td className="num">
                  {pt.macro != null ? `${pt.macro.toFixed(1)}%` : 'Pending'}
                </td>
                <td className="num">{pt.ppl.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="paper-digest-full">
        {isFullSha256
          ? 'Development split digest (SHA-256): '
          : 'Development split ID (16-char digest prefix): '}
        <code>{ds.splitDigest}</code>
      </p>
    </section>
  );
}

const articleSameAs = [ZENODO_DOI_URL, PAPER_PDF_URL, CODE_REPO_URL].filter(
  (url): url is string => Boolean(url),
);

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'ScholarlyArticle',
      '@id': `${pageUrl}#article`,
      headline: PAPER_TITLE,
      description: pageDescription,
      url: pageUrl,
      inLanguage: 'en',
      author: { '@id': SITE_IDS.founder },
      publisher: { '@id': SITE_IDS.organization },
      license: PAPER_LICENSES.manuscript.url,
      ...(articleSameAs.length > 0 ? { sameAs: articleSameAs } : {}),
      about: [
        'Key-value cache compression',
        'Long-context language models',
        'Per-session KV byte ledger',
        'Transactional KV replay',
      ],
    },
    founderPersonNode(),
    organizationNode(),
    ...datasetEntries.map(([key, ds]) => ({
      '@type': 'Dataset',
      '@id': `${pageUrl}#dataset-${key}`,
      name: ds.label,
      description:
        ds.status === 'confirmatory_locked'
          ? 'Confirmatory prespecified (hash-frozen) N=64 benchmark comparing Context Folding against matched-cap and Full KV baselines under per-session byte accounting and query-blind doc_then_query evaluation.'
          : 'Development baseline sweep comparing Context Folding against capped and uncompressed O(L) KV baselines under strict byte matching and query-blind doc_then_query evaluation.',
      url: pageUrl,
      identifier: ds.splitDigest,
      creator: { '@id': SITE_IDS.organization },
      measurementTechnique:
        ds.status === 'confirmatory_locked'
          ? `confirmatory sequestered split, per_session_byte_cap=True, query-blind doc_then_query, L=${ds.length ?? 16384}, N=${ds.sampleCount ?? 64}`
          : `development baseline sweep, strict_byte_match=True, query-blind doc_then_query, L=${ds.length ?? 4096}, N=${ds.sampleCount ?? 24}`,
    })),
    breadcrumbList(pageUrl, [
      { name: site.name, item: site.url },
      { name: 'Papers', item: `${site.url}/papers` },
      { name: 'Context Folding', item: pageUrl },
    ]),
  ],
};

export default function ContextFoldingPaperPage() {
  return (
    <main className="paper-sheet">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(structuredData),
        }}
      />
      <article className="paper-essay">
        <div className="paper-essay-spine">
          <nav className="paper-nav paper-nav-actions" aria-label="Navigation">
            <StudioButton href="/papers" label="Back to Papers" direction="back" iconOnly />
            <StudioButton href="/" label={site.name} />
          </nav>

          <header className="paper-essay-header">
            <p className="paper-dateline">December 2026 · 10 min read</p>
            <h1 className={`paper-essay-title ${displayFont.className}`}>{PAPER_TITLE}</h1>
            <p className="paper-byline" data-testid="paper-author-slot">
              <a
                href={PAPER_AUTHOR.orcidUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="paper-inline-anchor"
              >
                {PAPER_AUTHOR.name}
              </a>{' '}
              · {PAPER_AUTHOR.publisher}
            </p>

            <div
              className="paper-artifact-strip"
              aria-label="Paper release artifacts"
              data-testid="paper-link-slot"
            >
              {PAPER_PDF_URL && (
                <a
                  href={PAPER_PDF_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="paper-artifact-link"
                  data-artifact-slot="pdf"
                >
                  <span>PDF</span>
                  <span className="voxel-arrow" aria-hidden="true">
                    {'↗\uFE0E'}
                  </span>
                </a>
              )}
              <span className="paper-artifact-sep" aria-hidden="true">
                ·
              </span>
              {ZENODO_DOI_URL && (
                <a
                  href={ZENODO_DOI_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="paper-artifact-link"
                  data-artifact-slot="zenodo"
                >
                  <span>DOI</span>
                  <span className="voxel-arrow" aria-hidden="true">
                    {'↗\uFE0E'}
                  </span>
                </a>
              )}
              <span className="paper-artifact-sep" aria-hidden="true">
                ·
              </span>
              {CODE_REPO_URL && (
                <a
                  href={CODE_REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="paper-artifact-link"
                  data-artifact-slot="code"
                >
                  <span>GitHub</span>
                  <span className="voxel-arrow" aria-hidden="true">
                    {'↗\uFE0E'}
                  </span>
                </a>
              )}
            </div>

            <div className="paper-essay-prose paper-opening-prose">
              <p className="paper-lead-para">
                Long-context serving pays a linear memory tax: every token across every concurrent
                session appends fresh Key and Value tensors to memory. Evicting low-attention tokens
                saves space yet discards rare facts before a question arrives; averaging adjacent
                keys mixes rotary position angles (RoPE) and collapses retrieval.{' '}
                <strong>
                  Can a frozen LLM compress its KV cache 6.7x to 8x before seeing the question,
                  preserving both global repetition counts and exact verbatim details?
                </strong>
              </p>
              <p>
                Yes. <strong>Context Folding</strong> groups similar tokens into real-token
                exemplars that keep their true rotary phases, stores calibrated integer token counts
                (<var className="paper-math-var">m</var>
                <sub>j</sub>) so attention reflects repetition, and budgets a compact raw token-ID
                ring (3 bytes/token) inside the same per-session byte cap to reopen specific
                passages on demand.
              </p>
            </div>

            <ol className="paper-findings" aria-label="Key findings">
              <li>
                <a href="#folding" className="paper-finding-link">
                  Real-token exemplars and calibrated counts beat eviction without replay (H5).
                </a>{' '}
                At an 8x (12.5%) byte cap on 16K Qwen2.5-3B with replay disabled on both sides,
                CF-Count-Realloc leads H2O-Q4 by <strong>+17.86 pp</strong> on four-task M4C (0.547
                vs. 0.368, p<sub>Holm</sub> = 0.00006; Fig. 2).
              </li>
              <li>
                <a href="#replay" className="paper-finding-link">
                  Folding plus bounded verbatim replay lifts 16K RULER-6 by +13.24 pp (H6).
                </a>{' '}
                Combining folded representation and the 3L + 16 B raw token-ID ring inside the same
                byte cap beats replay-free KeyDiff by <strong>+13.24 pp</strong> (p<sub>Holm</sub> =
                0.00006; +1.3 pp descriptive vs. matched-replay H2O-Q4 + Replay) and recovers{' '}
                <strong>62/64 (0.969)</strong> needles vs. <strong>59/64 (0.922)</strong> for Full
                KV on 16K Core (exploratory; Fig. 3).
              </li>
              <li>
                <a href="#pareto-frontier" className="paper-finding-link">
                  Three-axis memory-quality tradeoffs across confirmatory and development suites.
                </a>{' '}
                In descriptive 3D comparisons of compression, retrieval, and aggregation, Context
                Folding leads matched-cap eviction and merging baselines on 16K confirmatory and
                16-method development sweeps, while 4K confirmatory Qwen2.5-3B leaves both
                CF-Count-Realloc (78.9% retrieval, 77.7% aggregation) and H2O-Q4 + Replay (81.3%
                retrieval, 52.3% aggregation) nondominated (Fig. 4).
              </li>
              <li>
                <a href="#serving" className="paper-finding-link">
                  Reference prefix snapshots restore in 18-26 ms; a separate ERNIE CUDA engine lifts
                  session capacity 6.4x.
                </a>{' '}
                In the Python reference harness, saved 4K folded prefixes reproduce tokens
                bit-for-bit across 32/32 checks (1.98x-2.46x faster amortized TTFT over 8 questions;
                Fig. 5). Separately, in our C++/CUDA MLA engine serving ERNIE-5.5 on four DGX Sparks
                (TP=4), Context Folding raises the configured 16-session cap from 40,960 to 262,144
                tokens (<strong>6.4x</strong>) with <strong>+20-39%</strong> faster 4-way
                decode-window throughput; prefix snapshots, calibrated folding, and raw-ID replay
                are not yet fused in that serving path (Fig. 6).
              </li>
            </ol>

            <div className="paper-essay-prose paper-post-findings">
              <p>
                On Qwen2.5-3B-Instruct at 16K context (576.0 MiB uncompressed BF16), the strict
                12.5% per-session target cap is <strong>72.00 MiB</strong>. CF-Count-Realloc fits
                all retained KV tensors, quantization scales, slot metadata, head statistics, and
                the 49,168-byte raw token-ID replay ring into a nominal allocation of{' '}
                <strong>71.99 MiB (8.00x)</strong> with zero weight updates.
              </p>
            </div>
          </header>

          {/* Chapter 1 */}
          <section id="memory-wall" className="paper-chapter" aria-labelledby="ch1-heading">
            <h2 id="ch1-heading" className={`paper-chapter-heading ${displayFont.className}`}>
              <span className="paper-chapter-num" aria-hidden="true">
                1
              </span>
              <span>The linear KV memory wall</span>
            </h2>
            <div className="paper-essay-prose">
              <p>
                Query-blind (<code>doc_then_query</code>) compression must compact a document before
                any user prompt arrives. Uncompressed BF16 KV caches grow linearly with sequence
                length <var className="paper-math-var">L</var> and concurrent session count{' '}
                <var className="paper-math-var">S</var>: 144.0 MiB at 4K and 576.0 MiB at 16K on
                Qwen2.5-3B-Instruct (GQA 8:1), 768.0 MiB at 4K on SmolLM2-1.7B-Instruct (Full MHA),
                and a 40,960-token per-session ceiling across S=16 sessions for
                ERNIE-5.5-Flash-Preview on four DGX Sparks.
              </p>
              <p>
                To keep every comparison honest, Context Folding enforces an{' '}
                <strong>all-buffer per-session byte ledger</strong>: one strict target cap (15% of
                BF16 Full KV at 4K = 6.67x; 12.5% = 72.00 MiB at 16K, where CF-Count-Realloc
                allocates 71.99 MiB = 8.00x) accounts for retained KV tensors, quantization scales,
                slot metadata, head statistics, and the 49,168-byte verbatim replay ring together.
                We report retained state, active state plus optional rollback snapshot, compaction
                scratch, and simultaneous peak VRAM separately while process overhead sits outside
                the session cap. Because a 3-bit TurboQuant diagnostic at a 30% cap showed 6.4x
                higher Layer-0 logit-MAE sensitivity than later layers, Layer 0 stays in BF16 while
                deeper layers store 4-bit Hadamard (RHT-Q4) leaders.
              </p>
            </div>
            <KvMemoryWallAnim />
          </section>

          {/* Chapter 2 */}
          <section id="folding" className="paper-chapter" aria-labelledby="ch2-heading">
            <h2 id="ch2-heading" className={`paper-chapter-heading ${displayFont.className}`}>
              <span className="paper-chapter-num" aria-hidden="true">
                2
              </span>
              <span>Real-token exemplars and calibrated integer mass</span>
            </h2>
            <div className="paper-essay-prose">
              <p>
                Two common compression families break under query-blind evaluation. Eviction methods
                (H2O, SnapKV, StreamingLLM) permanently discard tokens needed for frequency counting
                or unforeseen questions. Vector-merging methods (KVMerger at 18.3% 16K macro, D2O at
                21.2% 16K macro on the development sweep) average keys at distinct RoPE angles,
                causing phase cancellation that erases dot-product fidelity.
              </p>
              <p>
                Context Folding clusters similar tokens, retains{' '}
                <strong>one real token&apos;s KV</strong> per group so its rotary phase remains
                exact, and records an integer token count{' '}
                <var className="paper-math-var">m</var>
                <sub>j</sub> ≥ 1. Each retained slot receives a calibrated attention bias:
              </p>
            </div>

            <div
              className="paper-eq"
              role="math"
              aria-label="Attention bias for head h and multiplicity m sub j equals log of 1 plus m sub j minus 1 times exp of beta sub h"
            >
              <div className="paper-eq-wide">
                <span className="paper-eq-fn">bias</span>
                <sub>
                  <var>h</var>
                </sub>
                (<var>m</var>
                <sub>
                  <var>j</var>
                </sub>
                ) = <span className="paper-eq-fn">log</span>(1 + (<var>m</var>
                <sub>
                  <var>j</var>
                </sub>{' '}
                − 1) <span className="paper-eq-fn">exp</span>(
                <var>β</var>
                <sub>
                  <var>h</var>
                </sub>
                ))
              </div>
              <div className="paper-eq-narrow">
                <div>
                  <span className="paper-eq-fn">bias</span>
                  <sub>
                    <var>h</var>
                  </sub>
                  (<var>m</var>
                  <sub>
                    <var>j</var>
                  </sub>
                  ) =
                </div>
                <div>
                  <span className="paper-eq-fn">log</span>(1 + (<var>m</var>
                  <sub>
                    <var>j</var>
                  </sub>{' '}
                  − 1) <span className="paper-eq-fn">exp</span>(
                  <var>β</var>
                  <sub>
                    <var>h</var>
                  </sub>
                  ))
                </div>
              </div>
            </div>

            <div className="paper-essay-prose">
              <p>
                One scalar <var className="paper-math-var">β</var>
                <sub>h</sub> per KV head is fit on the document alone and frozen before any question
                arrives (<var className="paper-math-var">m</var>
                <sub>j</sub> = 1 always yields zero bias; <var className="paper-math-var">β</var>
                <sub>h</sub> = 0 recovers <span className="paper-eq-fn">log</span>(
                <var className="paper-math-var">m</var>
                <sub>j</sub>)). On a frozen four-document trace, count calibration (CF-Count)
                recovered 88.8% of CF-Phase&apos;s output-L2 error reduction over log(n) (0.2840 to
                0.2360 vs. 0.2299), and reallocating the saved metadata from 44 B/slot to 24 B/slot
                (CF-Count-Realloc) freed about 7% more standard-layer KV slots and reached 0.2236 on
                its own trajectory in roughly half the runtime. Because CF-Phase ran at 2.02x summed
                runtime across 256 matched pairs (median generation TTFT 86.39 s vs. 41.99 s =
                2.06x), missing both the prespecified 2.0x H4 latency gate and Holm threshold (p
                <sub>Holm</sub> = 0.1153), CF-Count-Realloc remained the default.
              </p>
              <p>
                For Layer 0, <strong>CF-Witness</strong> adds a zero-byte reciprocal-neighbor
                survivor certificate so two mutually similar tokens cannot both mark each other
                expendable, cutting Layer-0 twin deletions from 9,027 pairs to 0 and lowering
                relative output-L2 error by 26.35% with zero extra retained bytes.
              </p>
            </div>

            <ExemplarFoldingAnim />

            <aside className="paper-takeaway" aria-label="H5 no-replay isolation result">
              <span className="paper-callout-eyebrow">Confirmatory H5 · No-Replay Isolation</span>
              <p className="paper-takeaway-body">
                With replay disabled on both sides at the 12.5% (72.00 MiB) cap on 16K Qwen2.5-3B,
                CF-Count-Realloc reaches <strong>0.547 M4C</strong> (0.844 FWE aggregation) vs.{' '}
                <strong>0.368</strong> for H2O-Q4: a <strong>+17.86 pp</strong> gain (95% CI
                [+12.10, +23.66], p<sub>raw</sub> = 0.00001, p<sub>Holm</sub> = 0.00006).
              </p>
            </aside>
          </section>

          {/* Chapter 3 */}
          <section id="replay" className="paper-chapter" aria-labelledby="ch3-heading">
            <h2 id="ch3-heading" className={`paper-chapter-heading ${displayFont.className}`}>
              <span className="paper-chapter-num" aria-hidden="true">
                3
              </span>
              <span>Bounded verbatim replay with exact count conservation</span>
            </h2>
            <div className="paper-essay-prose">
              <p>
                Calibrated counts preserve global repetition structure, yet exact quotes, IDs, and
                rare needles still require verbatim tokens. Inside the same per-session byte cap, a
                fixed-size ring stores raw token IDs at 3 bytes per token (3
                <var className="paper-math-var">L</var> + 16 bytes for{' '}
                <var className="paper-math-var">L</var> tokens, or 49,168 bytes at 16K). When a
                query matches a stored span, let <var className="paper-math-var">K</var> be the
                accepted insertions plus split replacements; the planner verifies every KV head
                before mutating live cache state:
              </p>
            </div>

            <div
              className="paper-eq"
              role="math"
              aria-label="K less than or equal to M minus P minus U and K less than or equal to M minus 1, with the sum over j of m sub j equal to N folded"
            >
              <div className="paper-eq-wide">
                <var>K</var> ≤ <var>M</var> − <var>P</var> − <var>U</var>
                <span className="paper-eq-gap">and</span>
                <var>K</var> ≤ <var>M</var> − 1,
                <span className="paper-eq-sep" aria-hidden="true" />
                <span className="paper-eq-sigma">
                  Σ
                  <sub>
                    <var>j</var>
                  </sub>
                </span>
                <var>m</var>
                <sub>
                  <var>j</var>
                </sub>{' '}
                = <var>N</var>
                <sub>folded</sub>
              </div>
              <div className="paper-eq-narrow">
                <div>
                  <var>K</var> ≤ <var>M</var> − <var>P</var> − <var>U</var>{' '}
                  <span className="paper-eq-gap">and</span> <var>K</var> ≤ <var>M</var> − 1
                </div>
                <div>
                  <span className="paper-eq-sigma">
                    Σ
                    <sub>
                      <var>j</var>
                    </sub>
                  </span>
                  <var>m</var>
                  <sub>
                    <var>j</var>
                  </sub>{' '}
                  = <var>N</var>
                  <sub>folded</sub>
                </div>
              </div>
            </div>

            <div className="paper-essay-prose">
              <p>
                Across <var className="paper-math-var">M</var> occupied folded slots,{' '}
                <var className="paper-math-var">P</var> pinned anchors, and{' '}
                <var className="paper-math-var">U</var> protected split sources, at least one folded
                slot always survives. Occupied victim slots fold their counts into survivors first,
                and each reopened verbatim singleton (<var className="paper-math-var">m</var> = 1)
                debits 1 count from a surviving group in the same atomic transaction so total
                integer multiplicity across the folded store stays equal to{' '}
                <var className="paper-math-var">N</var>
                <sub>folded</sub> in every head (excluding separately retained attention sinks and
                the local window, while donor ancestry and continuous attention mass remain
                approximate).
              </p>
            </div>

            <VerbatimReplayAnim />

            <aside className="paper-takeaway" aria-label="H6 RULER-6 and 16K Needle results">
              <span className="paper-callout-eyebrow">Confirmatory H6 &amp; Exploratory Needle</span>
              <p className="paper-takeaway-body">
                On 16K RULER-6 at the 8x cap, CF-Count-Realloc with replay beats replay-free KeyDiff
                by <strong>+13.24 pp</strong> (0.503 vs. 0.370, p<sub>Holm</sub> = 0.00006), a joint
                gain from folded representation and verbatim replay (+1.3 pp descriptive over
                matched-replay H2O-Q4 + Replay at 0.490). CF-Witness+Val leads compressed methods at{' '}
                <strong>0.531</strong> (83.1% of Full KV 0.639), and on 16K Core Needle
                (exploratory) CF-Count-Realloc recovers <strong>62/64 (0.969)</strong> needles vs.{' '}
                <strong>59/64 (0.922)</strong> for Full KV.
              </p>
            </aside>
          </section>

          {/* Chapter 4 Intro */}
          <section id="pareto-frontier" className="paper-chapter" aria-labelledby="ch4-heading">
            <h2 id="ch4-heading" className={`paper-chapter-heading ${displayFont.className}`}>
              <span className="paper-chapter-num" aria-hidden="true">
                4
              </span>
              <span>Walking the 3D memory-quality Pareto frontier</span>
            </h2>
            <div className="paper-essay-prose">
              <p>
                Compression only matters when exact retrieval and distributed aggregation survive
                together. We evaluate compression ratio (x), exact retrieval (y), and distributed
                aggregation (z) across six prespecified, hash-frozen confirmatory hypotheses (H1-H6,
                18/18 locked shards, N=64 items per task, 100,000 paired stratified bootstrap and
                sign-flip draws, familywise Holm-Bonferroni alpha = 0.05), alongside separate
                development baseline sweeps.
              </p>
              <p>
                The two Holm-significant wins are H5 (no-replay representation at 16K) and H6 (16K
                RULER-6 vs. replay-free KeyDiff). Matched-replay contrasts against H2O-Q4 + Replay
                produced positive nominal intervals at 16K (H1: +6.11 pp, p<sub>raw</sub> = 0.0276,
                p<sub>Holm</sub> = 0.1102) and 4K (H2: +5.17 pp, p<sub>raw</sub> = 0.0360, p
                <sub>Holm</sub> = 0.1102), where both CF-Count-Realloc (78.9% retrieval, 77.7%
                aggregation) and H2O-Q4 + Replay (81.3% retrieval, 52.3% aggregation) are
                nondominated on the 3D plot. On SmolLM2-1.7B Full MHA with zero retuning (H3),
                CF-Count-Realloc retained 96.8% of Full KV M4C (0.572 vs. 0.591) and tied H2O-Q4 +
                Replay to three decimals (0.572 vs. 0.572, p<sub>Holm</sub> = 0.9892) while leading
                on 3 of 4 tasks with 0.23 lower unrounded perplexity.
              </p>
            </div>
          </section>
        </div>

        {/* Wide Plate: Figure 4 (3D Pareto Walkthrough) + Inline Table 1 + Native <details> Archive */}
        <div className="paper-wide-plate">
          <Pareto3DClient data={contextFoldingParetoData} figureLabel="Figure 4" />

          <ConfirmatoryLedger headingClassName={displayFont.className} />

          <details
            className="paper-archive-details"
            id="baseline-archive"
            data-testid="baseline-archive-details"
          >
            <summary className="paper-archive-summary">
              <span>
                Development baseline sweeps (4K 16-method, 16K 12-method) &amp; CFv1 scaling archive
                ({archivedCfv1Entries.length} runs)
              </span>
            </summary>
            <div className="paper-archive-body">
              {primaryCfv2Entries.map(([key, ds]) => {
                const meta = CFV2_SECTION_META[key];
                const heading = meta?.title ?? `Development baseline sweep (${ds.label})`;
                const note =
                  meta?.note ?? `${ds.label} · Full KV ${ds.fullKvMib.toFixed(1)} MiB.`;
                return renderResultsTable(key, ds, heading, note);
              })}

              {archivedCfv1Entries.map(([key, ds]) => {
                const heading = CFV1_SECTION_TITLES[key] ?? `${ds.label} (scaling archive)`;
                const note = `${ds.label} · Full KV ${ds.fullKvMib.toFixed(1)} MiB.`;
                return renderResultsTable(key, ds, heading, note);
              })}
            </div>
          </details>
        </div>

        {/* Chapter 5 */}
        <div className="paper-essay-spine">
          <section id="serving" className="paper-chapter" aria-labelledby="ch5-heading">
            <h2 id="ch5-heading" className={`paper-chapter-heading ${displayFont.className}`}>
              <span className="paper-chapter-num" aria-hidden="true">
                5
              </span>
              <span>Millisecond snapshots and four-Spark ERNIE-5.5 serving</span>
            </h2>

            <h3 className="paper-subhead">Bit-exact prefix snapshots in 18-26 ms</h3>
            <div className="paper-essay-prose">
              <p>
                In the Python reference harness on an RTX 3060, folding a 4K Qwen2.5-3B prefix
                produces a 21.581 MiB retained checkpoint (43.163 MiB active state plus rollback
                snapshot). Restoring a saved folded prefix runs in <strong>18-26 ms</strong> and
                reproduced direct folded logits and generated tokens bit-for-bit across{' '}
                <strong>32/32 verification checks</strong>. Across eight questions on a shared
                document, snapshot reuse lowers amortized time to first token from 9.22 s to 4.65 s
                (<strong>1.98x</strong>) for CF-Count-Realloc and from 13.37 s to 5.44 s (
                <strong>2.46x</strong>) for CF-Phase. Uncompressed Full KV remains faster at 1.60 s;
                on a single question, snapshotting slowed CF-Count-Realloc, whereas CF-Phase
                measured 12.94 s with reuse vs. 13.09 s fresh.
              </p>
            </div>

            <SnapshotRestoreAnim />

            <h3 className="paper-subhead">
              Four-Spark ERNIE-5.5 production serving (CF-ERNIE-Unified)
            </h3>
            <div className="paper-essay-prose">
              <p>
                Separately from the Python reference harness, we implemented{' '}
                <strong>CF-ERNIE-Unified</strong> (build{' '}
                <code>{PRODUCTION_CASE_STUDY.buildRef}</code>) in our C++/CUDA MLA fork of
                KindlingAI&apos;s <code>gr8</code> engine serving{' '}
                <a
                  href={PRODUCTION_CASE_STUDY.modelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="paper-inline-anchor"
                >
                  {PRODUCTION_CASE_STUDY.model}
                </a>{' '}
                across four DGX Sparks (<code>TP=4</code>, <code>MTP=5</code>, <code>REUSE=1</code>,{' '}
                <code>TP_SHARD_COMPACT=1</code>, <code>v2_calib=0</code>). Prefix snapshots,
                calibrated folding, and raw-ID replay from the Python reference harness have not yet
                been fused into this CUDA serving path.
              </p>
              <p>
                Across 16 configured session slots (<code>S=16</code>), the per-session context cap
                rises <strong>6.4x</strong> from 40,960 to <strong>262,144 tokens</strong>, backed
                by a 128K-token striped pinned-host recovery archive (2 GiB guard per Spark). At
                four active requests (<code>C=4</code>), decode-window throughput rises{' '}
                <strong>+39.0%</strong> at 15K (74.68 vs. 53.72 tok/s, 4/4 needles),{' '}
                <strong>+19.9%</strong> at 32K (57.51 vs. 47.98 tok/s, 3/4 vs. 2/4 needles), and{' '}
                <strong>+22.7%</strong> at 64K (38.44 vs. 31.34 tok/s, 1/4 vs. 1/4 needles). On the
                separate short-suite aggregate, CF passed <strong>30/30 (100%)</strong> checks: 25
                needle checks (21 across the three listed 15K waves at <code>C=1</code>,{' '}
                <code>C=4</code>, and <code>C=16</code>, plus 4 from 8K/16K/32K multi-turn and 16K
                single-turn cases) and 5 structured fields at 16K, including 16/16 needles at 15K{' '}
                <code>C=16</code> (+10.6% sum tok/s).
              </p>
              <p>
                Operating limits and configuration details matter equally: the 32K and 64K matched
                waves compared stock BF16 configured at <code>S=4 / 64K</code> against CF configured
                at <code>S=16 / 262K</code> (one wave per arm). At 15K-32K, end-to-end throughput
                including prefill trailed BF16 by 4-6% and median TTFT rose 12-15%; at 15K{' '}
                <code>C=16</code>, decode-window throughput fell 3.3% (47.90 vs. 49.55 tok/s); at
                64K <code>C=4</code>, unequal completions (512 vs. 460 tokens in 69.69 vs. 66.41 s)
                leave E2E throughput unranked; and BF16 ran an extra <code>C=8</code> wave before
                15K <code>C=16</code>.
              </p>
            </div>

            <SparkCapacityAnim />
          </section>
        </div>

        {/* Wide Plate: Table 2 (ERNIE-5.5 Matched Waves on Warm Paper) */}
        <div className="paper-wide-plate">
          <section
            id="production-case-study"
            className="paper-results"
            aria-labelledby="table2-heading"
            data-testid="production-case-study"
          >
            <div className="paper-section-head">
              <span className="paper-callout-eyebrow">
                Table 2 · {PRODUCTION_CASE_STUDY.hardware} · Build {PRODUCTION_CASE_STUDY.buildRef}
              </span>
              <h3
                id="table2-heading"
                className={`paper-section-subtitle ${displayFont.className}`}
              >
                ERNIE-5.5 matched waves vs. stock BF16
              </h3>
              <p className="paper-section-note">
                At 15K C=16 (CF S=16/262K vs. BF16 S=16/40K), all 16/16 needles returned and sum
                decode throughput rose 10.6%. The separate 15K C=4 wave reached 74.68 vs. 53.72
                tok/s (+39.0%, 4/4 needles). At 32K and 64K C=4, BF16 ran with S=4/64K vs. CF
                S=16/262K (one wave per arm).
              </p>
            </div>

            <div className="paper-table-scroll" data-testid="ernie-zone-table4">
              <table className="paper-table paper-table-sticky" data-v09-table="ernie_table4_refresh">
                <thead>
                  <tr>
                    <th scope="col">Wave</th>
                    <th scope="col" className="num">
                      Dec-Win tok/s
                    </th>
                    <th scope="col" className="num">
                      E2E tok/s
                    </th>
                    <th scope="col" className="num">
                      Sum tok/s
                    </th>
                    <th scope="col" className="num">
                      TTFT p50
                    </th>
                    <th scope="col">Needles</th>
                  </tr>
                </thead>
                <tbody>
                  {PRODUCTION_CASE_STUDY.matchedWaves.map((row) => (
                    <tr
                      key={row.id}
                      data-v09-row={row.id}
                      className={row.highlight ? 'is-hero-row' : undefined}
                    >
                      <td>
                        <div className="table-method-name">{row.wave}</div>
                      </td>
                      <td className="num">
                        {row.decWinCf}
                        <span className="table-sub-num">{row.decWinCompare}</span>
                      </td>
                      <td className="num">
                        {row.e2eCf}
                        <span className="table-sub-num">{row.e2eCompare}</span>
                      </td>
                      <td className="num">
                        {row.sumCf}
                        <span className="table-sub-num">{row.sumCompare}</span>
                      </td>
                      <td className="num">{row.ttftP50}</td>
                      <td className="table-comparison-cell">
                        <strong>{row.needles}</strong> ({row.needlesCompare})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="paper-protocol-footnote">
              <p>{PRODUCTION_CASE_STUDY.matchedWavesNote}</p>
              <p>{PRODUCTION_CASE_STUDY.contractNote}</p>
            </div>
          </section>
        </div>

        {/* Closing Colophon & Footer */}
        <div className="paper-essay-spine">
          <section
            id="artifacts"
            className="paper-chapter paper-colophon-section"
            aria-labelledby="colophon-heading"
          >
            <h2 id="colophon-heading" className={`paper-chapter-heading ${displayFont.className}`}>
              Artifacts, citation and license
            </h2>

            <dl className="paper-colophon" aria-label="Release artifacts, models, and licenses">
              <div>
                <dt>Author</dt>
                <dd className="paper-protocol-author">
                  <span>
                    {PAPER_AUTHOR.name} · Publisher {PAPER_AUTHOR.publisher}
                  </span>
                  <a
                    href={PAPER_AUTHOR.orcidUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="paper-protocol-link"
                  >
                    <span>ORCID {PAPER_AUTHOR.orcidId}</span>
                    <span className="voxel-arrow" aria-hidden="true">
                      {'↗\uFE0E'}
                    </span>
                  </a>
                </dd>
              </div>

              <div>
                <dt>Release Artifacts</dt>
                <dd className="paper-protocol-artifacts">
                  {PAPER_PDF_URL && (
                    <a
                      href={PAPER_PDF_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="paper-protocol-link"
                    >
                      <span>Paper PDF</span>
                      <span className="voxel-arrow" aria-hidden="true">
                        {'↗\uFE0E'}
                      </span>
                    </a>
                  )}
                  {ZENODO_DOI_URL && (
                    <a
                      href={ZENODO_DOI_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="paper-protocol-link"
                    >
                      <span>Zenodo Archive &amp; DOI</span>
                      <span className="voxel-arrow" aria-hidden="true">
                        {'↗\uFE0E'}
                      </span>
                    </a>
                  )}
                  {CODE_REPO_URL && (
                    <a
                      href={CODE_REPO_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="paper-protocol-link"
                    >
                      <span>Code &amp; Evaluation Harness</span>
                      <span className="voxel-arrow" aria-hidden="true">
                        {'↗\uFE0E'}
                      </span>
                    </a>
                  )}
                </dd>
              </div>

              <div>
                <dt>Evaluated Models</dt>
                <dd className="paper-protocol-models">
                  <a
                    href={MODEL_LINKS.qwen2_5_3b.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="paper-protocol-link"
                  >
                    <span>{MODEL_LINKS.qwen2_5_3b.name}</span>
                    <span className="voxel-arrow" aria-hidden="true">
                      {'↗\uFE0E'}
                    </span>
                  </a>
                  <a
                    href={MODEL_LINKS.smollm2_1_7b.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="paper-protocol-link"
                  >
                    <span>{MODEL_LINKS.smollm2_1_7b.name}</span>
                    <span className="voxel-arrow" aria-hidden="true">
                      {'↗\uFE0E'}
                    </span>
                  </a>
                  <a
                    href={MODEL_LINKS.qwen2_5_7b.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="paper-protocol-link"
                  >
                    <span>{MODEL_LINKS.qwen2_5_7b.name}</span>
                    <span className="voxel-arrow" aria-hidden="true">
                      {'↗\uFE0E'}
                    </span>
                  </a>
                  <a
                    href={PRODUCTION_CASE_STUDY.modelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="paper-protocol-link"
                  >
                    <span>{PRODUCTION_CASE_STUDY.model}</span>
                    <span className="voxel-arrow" aria-hidden="true">
                      {'↗\uFE0E'}
                    </span>
                  </a>
                </dd>
              </div>

              <div data-testid="paper-licenses">
                <dt>Licensing</dt>
                <dd className="paper-license-list">
                  <p>
                    <strong>Code &amp; Reference Harness:</strong>{' '}
                    <a
                      href={PAPER_LICENSES.code.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="paper-protocol-link"
                    >
                      <span>{PAPER_LICENSES.code.shortLabel}</span>
                      <span className="voxel-arrow" aria-hidden="true">
                        {'↗\uFE0E'}
                      </span>
                    </a>{' '}
                    +{' '}
                    <a href={PAPER_LICENSES.commercial.url} className="paper-protocol-link">
                      <span>{PAPER_LICENSES.commercial.label}</span>
                    </a>{' '}
                    ({site.email}).
                  </p>
                  <p>
                    <strong>Manuscript, Text &amp; Figures:</strong>{' '}
                    <a
                      href={PAPER_LICENSES.manuscript.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="paper-protocol-link"
                    >
                      <span>{PAPER_LICENSES.manuscript.label}</span>
                      <span className="voxel-arrow" aria-hidden="true">
                        {'↗\uFE0E'}
                      </span>
                    </a>{' '}
                    (Creative Commons Attribution 4.0 International).
                  </p>
                </dd>
              </div>
            </dl>

            <div className="paper-citation-block">
              <h3 className="paper-subhead">Citation (BibTeX)</h3>
              <pre className="paper-bibtex">
                <code>{BIBTEX_CITATION}</code>
              </pre>
            </div>
          </section>

          <footer className="paper-footer">
            <nav className="paper-footer-links paper-nav-actions" aria-label="Footer navigation">
              <StudioButton href="/papers" label="Back to Papers" direction="back" iconOnly />
              <StudioButton href="/" label={site.name} />
            </nav>
            <EmailCopy email={site.email} variant="click-reveal" />
          </footer>
        </div>
      </article>
    </main>
  );
}
