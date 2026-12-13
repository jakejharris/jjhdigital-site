import type { Metadata } from 'next';
import { displayFont } from '@/app/fonts';
import EmailCopy from '@/components/EmailCopy';
import StudioButton from '@/components/StudioButton';
import ConceptGuide from '@/components/papers/ConceptGuide';
import ConfirmatoryLedger from '@/components/papers/ConfirmatoryLedger';
import MechanismDiagram from '@/components/papers/MechanismDiagram';
import PaperDisclosure from '@/components/papers/PaperDisclosure';
import Pareto3DClient from '@/components/papers/Pareto3DClient';
import {
  MODEL_LINKS,
  contextFoldingParetoData,
  groupLabel,
  percentOfFullKv,
  type ParetoDataset,
} from '@/lib/papers/context-folding-data';
import {
  PAPER_AUTHOR,
  PAPER_DEFINITION,
  PAPER_SHORT_TITLE,
  PAPER_TITLE,
  PRODUCTION_CASE_STUDY,
  RELEASE_ARTIFACT_SLOTS,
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
    title: 'Full baseline field: 4K',
    note: 'Development split · Qwen2.5-3B (GQA 8:1) · 16 methods · 24 items/task · Full KV 144.4 MiB.',
  },
  qwen2_5_3b_16k: {
    title: 'Full baseline field: 16K',
    note: 'Development split · Qwen2.5-3B (GQA 8:1) · 12 methods · 12 items/task · Full KV 576.5 MiB.',
  },
};

const CFV1_SECTION_TITLES: Record<string, string> = {
  qwen2_5_7b: 'Qwen2.5-7B · 4K (scaling archive)',
  qwen2_5_7b_8k: 'Qwen2.5-7B · 8K (scaling archive)',
  qwen2_5_7b_16k: 'Qwen2.5-7B · 16K (scaling archive)',
  smollm2_1_7b: 'SmolLM2-1.7B · 4K (scaling archive)',
  smollm2_1_7b_8k: 'SmolLM2-1.7B · 8K (scaling archive)',
};

function renderResultsTable(
  key: string,
  ds: ParetoDataset,
  headingText: string,
  noteText: string,
  headingLevel: 'h2' | 'h3',
) {
  const HeadingTag = headingLevel;
  const isFullSha256 = /^[0-9a-f]{64}$/i.test(ds.splitDigest);
  return (
    <section
      key={key}
      className={headingLevel === 'h3' ? 'paper-results paper-results-archived' : 'paper-results'}
      aria-labelledby={`results-heading-${key}`}
    >
      <div className="paper-section-head">
        <HeadingTag
          id={`results-heading-${key}`}
          className={
            headingLevel === 'h3'
              ? `paper-section-subtitle ${displayFont.className}`
              : `paper-section-title ${displayFont.className}`
          }
        >
          {headingText}
        </HeadingTag>
        <p className="paper-section-note">{noteText}</p>
      </div>

      <div className="paper-table-scroll">
        <table className="paper-table" data-dataset={key}>
          <thead>
            <tr>
              <th scope="col">Method</th>
              <th scope="col">Class</th>
              <th scope="col" className="num">Comp.</th>
              <th scope="col" className="num">Retrieval</th>
              <th scope="col" className="num">Agg.</th>
              <th scope="col" className="num">Live KV</th>
              <th scope="col" className="num">Macro</th>
              <th scope="col" className="num">Long PPL ↓</th>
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
      <div className="paper-sheet-inner">
        <nav className="paper-nav paper-nav-actions" aria-label="Navigation">
          <StudioButton href="/papers" label="Back to Papers" direction="back" iconOnly />
          <StudioButton href="/" label={site.name} />
        </nav>

        <header className="paper-header">
          <h1 className={`paper-title ${displayFont.className}`}>{PAPER_SHORT_TITLE}</h1>
          <div className="paper-summary">
            <div className="paper-columns paper-intro">
              <p>{PAPER_DEFINITION}</p>
              <p>
                We set out to push the query-blind memory-quality Pareto frontier. Six hash-frozen
                tests (H1-H6) measure what survives compression before the question arrives.
              </p>
            </div>
            <dl className="paper-highlights" aria-label="Qwen2.5-3B at 16K">
              <div>
                <dt>Qwen2.5-3B · 16K</dt>
                <dd>
                  <span className={displayFont.className}>8x</span>
                  KV compression with a 12.5% cap and no weight changes.
                </dd>
              </div>
              <div>
                <dt>M4C · H5</dt>
                <dd>
                  <span className={displayFont.className}>+17.86 pp</span>
                  Over H2O-Q4 with no replay on either side.
                  <div>p<sub>Holm</sub> = 0.00006</div>
                </dd>
              </div>
              <div>
                <dt>RULER-6 · H6</dt>
                <dd>
                  <span className={displayFont.className}>+13.24 pp</span>
                  With replay against replay-free KeyDiff.
                  <div>p<sub>Holm</sub> = 0.00006</div>
                </dd>
              </div>
              <div>
                <dt>Needle · Exploratory</dt>
                <dd>
                  <span className={displayFont.className}>0.969</span>
                  62/64 with replay at 1/8 the memory. Full KV scored 0.922 (59/64).
                </dd>
              </div>
            </dl>
            <div className="paper-columns paper-serving">
              <p>
                On four DGX Sparks, ERNIE-5.5’s cap rose <strong>6.4x</strong> at S=16,
                from 40,960 to 262,144 tokens.
              </p>
              <p>
                At C=4, decode-window throughput rose <strong>20-39%</strong> over BF16, with{' '}
                {PRODUCTION_CASE_STUDY.decodeGains}
              </p>
            </div>
          </div>
          <dl className="paper-protocol" aria-label="Paper metadata and evaluation protocol">
            <div>
              <dt>Colophon</dt>
              <dd className="paper-protocol-author" data-testid="paper-author-slot">
                <span>
                  Author {PAPER_AUTHOR.name} · Publisher {PAPER_AUTHOR.publisher}
                </span>
                <a
                  href={PAPER_AUTHOR.orcidUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="paper-protocol-link"
                >
                  <span>ORCID {PAPER_AUTHOR.orcidId}</span>
                  <span className="voxel-arrow" aria-hidden="true">{'↗\uFE0E'}</span>
                </a>
              </dd>
            </div>
            <div>
              <dt>Artifacts</dt>
              <dd className="paper-protocol-artifacts" data-testid="paper-link-slot">
                {RELEASE_ARTIFACT_SLOTS.map((slot) =>
                  slot.url ? (
                    <a
                      key={slot.key}
                      href={slot.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="paper-protocol-link"
                      data-artifact-slot={slot.key}
                    >
                      <span>{slot.label}</span>
                      <span className="voxel-arrow" aria-hidden="true">{'↗\uFE0E'}</span>
                    </a>
                  ) : (
                    <span
                      key={slot.key}
                      className="paper-protocol-muted paper-artifact-pending"
                      data-artifact-slot={slot.key}
                      title={slot.description}
                    >
                      {slot.forthcomingLabel}
                    </span>
                  ),
                )}
              </dd>
            </div>
            <div>
              <dt>Models</dt>
              <dd className="paper-protocol-models">
                <a
                  href={MODEL_LINKS.qwen2_5_3b.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="paper-protocol-link"
                >
                  <span>{MODEL_LINKS.qwen2_5_3b.name}</span>
                  <span className="voxel-arrow" aria-hidden="true">{'↗\uFE0E'}</span>
                </a>
                <a
                  href={MODEL_LINKS.smollm2_1_7b.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="paper-protocol-link"
                >
                  <span>{MODEL_LINKS.smollm2_1_7b.name}</span>
                  <span className="voxel-arrow" aria-hidden="true">{'↗\uFE0E'}</span>
                </a>
                <a
                  href={MODEL_LINKS.qwen2_5_7b.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="paper-protocol-link"
                >
                  <span>{MODEL_LINKS.qwen2_5_7b.name}</span>
                  <span className="voxel-arrow" aria-hidden="true">{'↗\uFE0E'}</span>
                </a>
                <a
                  href={PRODUCTION_CASE_STUDY.modelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="paper-protocol-link"
                >
                  <span>{PRODUCTION_CASE_STUDY.model}</span>
                  <span className="voxel-arrow" aria-hidden="true">{'↗\uFE0E'}</span>
                </a>
              </dd>
            </div>
            <div>
              <dt>Protocol</dt>
              <dd>
                Locked 18/18 shards · 64 items/task · per-session cap (15% 4K / 12.5% 16K) · 3L+16
                B log · query-blind
              </dd>
            </div>
          </dl>
        </header>

        <Pareto3DClient data={contextFoldingParetoData} />

        {/* Single Tabbed Confirmatory N=64 Specimen Ledger (all 4 tables SSR-crawlable without JS) */}
        <ConfirmatoryLedger headingClassName={displayFont.className} />

        {/* Standalone Drafting Plate: Section 5.4 Pure-CF ERNIE-5.5 (3 Distinct Zones) */}
        <section
          id="production-case-study"
          className="paper-results ernie-plate"
          aria-labelledby="production-case-heading"
          data-testid="production-case-study"
        >
          <div className="paper-section-head">
            <span className="paper-callout-eyebrow">
              {PRODUCTION_CASE_STUDY.systemName} · {PRODUCTION_CASE_STUDY.hardware}
            </span>
            <h2
              id="production-case-heading"
              className={`paper-section-title ${displayFont.className}`}
            >
              6.4x the context cap across 16 sessions
            </h2>
            <div className="paper-columns paper-summary">
              <p>
                We built CF-ERNIE-Unified in our fork of KindlingAI’s gr8 CUDA inference engine
                to serve{' '}
                <a
                  href={PRODUCTION_CASE_STUDY.modelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="paper-protocol-link"
                >
                  <span>{PRODUCTION_CASE_STUDY.model}</span>
                  <span className="voxel-arrow" aria-hidden="true">{'↗\uFE0E'}</span>
                </a>{' '}
                on four DGX Sparks. We excluded unrelated serving optimizations to isolate
                Context Folding. At S=16, we configured 262,144 tokens per session vs 40,960 for
                stock BF16.
              </p>
              <p>
                At 15K C=16, rank 0 had 21.39 GiB free vs 16.77 GiB for BF16. With four active
                requests (C=4), decode-window throughput rose by{' '}
                {PRODUCTION_CASE_STUDY.decodeGains} Folding passed 30/30 short-suite recall
                checks and found 3/4 needles at 32K C=4 vs 2/4 for BF16.
              </p>
            </div>
          </div>

          <div className="ernie-plate-zones">
            {/* Zone A: Configured Architecture */}
            <div className="ernie-zone" data-testid="ernie-zone-architecture">
              <div className="ernie-zone-head">
                <span className="ernie-zone-index">A</span>
                <h3 className="ernie-zone-title">Configured architecture</h3>
              </div>
              <dl className="ernie-zone-grid" aria-label="Configured ERNIE-5.5 architecture">
                {PRODUCTION_CASE_STUDY.configuredArchitecture.map((item) => (
                  <div key={item.id} className="paper-case-metric">
                    <dt>{item.label}</dt>
                    <dd>{item.value}</dd>
                    <p className="paper-case-metric-detail">{item.detail}</p>
                  </div>
                ))}
              </dl>
              <div className="ernie-memory-strip" aria-label="Configured capacity partition">
                <div className="ernie-memory-bar" aria-hidden="true">
                  <span className="ernie-memory-seg ernie-memory-seg-kv" />
                  <span className="ernie-memory-seg ernie-memory-seg-archive" />
                </div>
                <p className="ernie-memory-caption">
                  Solid marks the live context cap. Hatching marks the shorter recovery window.
                </p>
              </div>
            </div>

            {/* Zone B: Locked Short Suite & Memory Headroom (ea91082) */}
            <div className="ernie-zone" data-testid="ernie-zone-probes">
              <div className="ernie-zone-head">
                <span className="ernie-zone-index">B</span>
                <h3 className="ernie-zone-title">
                  Short suite & memory headroom ({PRODUCTION_CASE_STUDY.buildRef})
                </h3>
              </div>
              <dl
                className="ernie-zone-grid ernie-zone-grid-2"
                aria-label="Locked short suite recall and memory headroom"
              >
                {PRODUCTION_CASE_STUDY.shortSuiteHighlights.map((metric) => (
                  <div key={metric.id} className="paper-case-metric">
                    <dt>{metric.label}</dt>
                    <dd>{metric.value}</dd>
                    <p className="paper-case-metric-detail">{metric.detail}</p>
                  </div>
                ))}
              </dl>
            </div>

            {/* Zone C: Locked Matched 3-Wave Benchmark (Pure-CF ea91082 vs Stock BF16) */}
            <div className="ernie-zone" data-testid="ernie-zone-table4">
              <div className="ernie-zone-head">
                <span className="ernie-zone-index">C</span>
                <h3 className="ernie-zone-title">
                  Matched 3-wave benchmark ({PRODUCTION_CASE_STUDY.buildRef} vs stock BF16)
                </h3>
              </div>
              <p className="ernie-zone-note">
                At 15K C=16, all 16 needles returned and the sum of per-stream decode rates
                rose 10.6%. The separate 15K C=4 run reached 74.68 vs 53.72 tok/s in the
                decode window.
              </p>

              <div className="paper-table-scroll">
                <table className="paper-table" data-v09-table="ernie_table4_refresh">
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
                      <th scope="col">Needles & Free RAM</th>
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
                          <div>
                            <strong>{row.needles}</strong> ({row.needlesCompare})
                          </div>
                          <div>
                            {row.freeRam} ({row.freeRamCompare})
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="paper-columns paper-digest-full">
                <p>{PRODUCTION_CASE_STUDY.matchedWavesNote}</p>
                <p>{PRODUCTION_CASE_STUDY.contractNote}</p>
              </div>
            </div>
          </div>
        </section>

        <MechanismDiagram headingClassName={displayFont.className} />

        <section className="paper-results" aria-labelledby="findings-heading">
          <h2 id="findings-heading" className={`paper-section-title ${displayFont.className}`}>
            Four findings behind the compression
          </h2>
          <div className="paper-columns paper-summary">
            <div>
              <h3 className="mechanism-headline">One scalar per KV head</h3>
              <p className="paper-section-note">
                Keeping a real token avoids averaging RoPE phases. On a four-document trace,
                one scalar recovered 88.8% of the four-band model’s reduction in output L2
                error over log(n). The count model ran in roughly half the time and fit
                about 7% more standard-layer KV slots under the same byte cap.
              </p>
            </div>
            <div>
              <h3 className="mechanism-headline">Preventing twin deletion for zero bytes</h3>
              <p className="paper-section-note">
                Two tokens can each look expendable because the other is so similar.
                CF-Witness gives one member of each reciprocal pair priority. Across four
                validation documents, Layer 0 twin deletions fell from 9,027 pairs to 0. Relative
                output L2 error fell 26.35% with no extra retained bytes.
              </p>
            </div>
            <div>
              <h3 className="mechanism-headline">Verbatim replay with exact counts</h3>
              <p className="paper-section-note">
                A ring stores raw token IDs at 3 bytes per token inside the same cap. Before
                reopening a passage, the planner checks that every restored token can take
                one count from a surviving group. The transaction preserves total integer
                multiplicity in every head.
              </p>
            </div>
            <div>
              <h3 className="mechanism-headline">Bit-exact snapshots in 18-26 ms</h3>
              <p className="paper-section-note">
                Restoring a folded prefix reproduced logits and tokens bit for bit in 32/32
                checks. At eight questions per document, reuse sped up amortized time to first
                token by 1.98x-2.46x over fresh compressed prefill.
              </p>
            </div>
          </div>
          <p className="paper-lead">
            For serving engines that reuse long prefixes, these results suggest a path to{' '}
            <span>6-8x</span> KV compression or more. Fold the document once, share the snapshot across
            questions and reopen only the passages each reader needs.
          </p>
        </section>

        <ConceptGuide headingClassName={displayFont.className} />

        <div className="paper-backmatter">
          {/* Full baseline-field development tables backing the 3D Pareto Explorer */}
          {primaryCfv2Entries.map(([key, ds]) => {
            const meta = CFV2_SECTION_META[key];
            const heading = meta?.title ?? `Full baseline field (${ds.label})`;
            const note = meta?.note ?? `${ds.label} · Full KV ${ds.fullKvMib.toFixed(1)} MiB.`;
            return renderResultsTable(key, ds, heading, note, 'h2');
          })}

          {/* Earlier Scaling Archive (collapsed with DecodeText + SSR-crawlable no-JS HTML) */}
          {archivedCfv1Entries.length > 0 && (
            <PaperDisclosure
              id="cfv1-scaling-archive"
              testId="cfv1-disclosure"
              eyebrow="SCALING ARCHIVE · EARLIER SWEEPS"
              title={`Model and length scaling archive (${archivedCfv1Entries.length} runs)`}
              meta="Qwen2.5-7B (4K / 8K / 16K) · SmolLM2-1.7B-Instruct (4K / 8K) · Earlier scaling sweeps"
              openLabel={`Show ${archivedCfv1Entries.length} tables`}
              closeLabel={`Hide ${archivedCfv1Entries.length} tables`}
            >
              {archivedCfv1Entries.map(([key, ds]) => {
                const heading = CFV1_SECTION_TITLES[key] ?? `${ds.label} (scaling archive)`;
                const note = `${ds.label} · Full KV ${ds.fullKvMib.toFixed(1)} MiB.`;
                return renderResultsTable(key, ds, heading, note, 'h3');
              })}
            </PaperDisclosure>
          )}

          <footer className="paper-footer">
            <nav className="paper-footer-links paper-nav-actions" aria-label="Footer navigation">
              <StudioButton href="/papers" label="Back to Papers" direction="back" iconOnly />
              <StudioButton href="/" label={site.name} />
            </nav>
            <EmailCopy email={site.email} variant="click-reveal" />
          </footer>
        </div>
      </div>
    </main>
  );
}
