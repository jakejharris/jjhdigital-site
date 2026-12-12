import type { Metadata } from 'next';
import { displayFont } from '@/app/fonts';
import EmailCopy from '@/components/EmailCopy';
import StudioButton from '@/components/StudioButton';
import ConceptGuide from '@/components/papers/ConceptGuide';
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
  CONFIRMATORY_N64_TABLES,
  CONFIRMATORY_PROTOCOL_SUMMARY,
  CORE_VS_RULER_TRADEOFF,
  PAPER_AUTHOR,
  PAPER_SHORT_TITLE,
  PAPER_SUBTITLE,
  PAPER_TITLE,
  PRODUCTION_CASE_STUDY,
  RELEASE_ARTIFACT_SLOTS,
  formatConfirmatoryScore,
  type ConfirmatoryTable,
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
  'Weight-frozen, query-blind KV cache compression under one all-buffer byte ledger (15% at 4K, 12.5% = 8x at 16K). Confirmatory N=64 results across Qwen2.5-3B and SmolLM2-1.7B plus pure-CF ERNIE-5.5 production serving on 4x DGX Spark TP=4.';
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
const primaryCfv2Entries = datasetEntries.filter(([, ds]) =>
  ds.points.some((p) => p.id.startsWith('cf2_')),
);
const archivedCfv1Entries = datasetEntries.filter(
  ([, ds]) => !ds.points.some((p) => p.id.startsWith('cf2_')),
);

const CFV2_SECTION_META: Record<string, { title: string; note: string }> = {
  qwen2_5_3b: {
    title: 'Sealed CFv2 4K results',
    note: 'Earlier sealed explorer reference · Qwen2.5-3B (GQA 8:1) · N=24 · L=4096 · Full KV 144.4 MiB.',
  },
  qwen2_5_3b_16k: {
    title: 'Sealed CFv2 16K results',
    note: 'Earlier sealed explorer reference · Qwen2.5-3B (GQA 8:1) · N=12 · L=16384 · Full KV 576.5 MiB.',
  },
};

const CFV1_SECTION_TITLES: Record<string, string> = {
  qwen2_5_7b: 'CFv1 scaling: Qwen2.5-7B (4K)',
  qwen2_5_7b_8k: 'CFv1 scaling: Qwen2.5-7B (8K)',
  qwen2_5_7b_16k: 'CFv1 scaling: Qwen2.5-7B (16K)',
  smollm2_1_7b: 'CFv1 scaling: SmolLM2-1.7B (4K)',
  smollm2_1_7b_8k: 'CFv1 scaling: SmolLM2-1.7B (8K)',
};

function renderConfirmatoryTable(table: ConfirmatoryTable) {
  return (
    <section
      key={table.id}
      className="paper-results paper-results-confirmatory"
      aria-labelledby={`confirmatory-heading-${table.id}`}
    >
      <div className="paper-section-head">
        <div className="paper-section-head-row">
          <h3
            id={`confirmatory-heading-${table.id}`}
            className={`paper-section-subtitle ${displayFont.className}`}
          >
            {table.title}
          </h3>
          <span className="paper-lock-tag">{table.lockStatus}</span>
        </div>
        <p className="paper-section-note">{table.note}</p>
      </div>

      <div className="paper-table-scroll">
        <table className="paper-table" data-v09-table={table.id}>
          <thead>
            <tr>
              <th scope="col">Method</th>
              <th scope="col">Class</th>
              <th scope="col" className="num">
                {table.metricHeader}
              </th>
              {table.showPplColumn && (
                <th scope="col" className="num">
                  Long PPL
                </th>
              )}
              <th scope="col">Key Comparison</th>
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr
                key={row.id}
                data-v09-row={row.id}
                className={
                  row.hero ? 'is-hero-row' : row.oracle ? 'is-oracle-row' : undefined
                }
              >
                <td>
                  <div className="table-method-name">{row.method}</div>
                </td>
                <td className="table-group">{row.regime}</td>
                <td className="num">
                  {row.primaryMetric !== null ? (
                    formatConfirmatoryScore(row.primaryMetric)
                  ) : (
                    <span
                      className="paper-tbd-badge"
                      title={row.tbdLabel ?? 'Pending final confirmatory run'}
                    >
                      TBD
                    </span>
                  )}
                </td>
                {table.showPplColumn && (
                  <td className="num">
                    {row.ppl != null ? (
                      row.ppl.toFixed(2)
                    ) : (
                      <span className="paper-tbd-badge" title="TBD (final lock)">
                        TBD
                      </span>
                    )}
                  </td>
                )}
                <td className="table-comparison-cell">
                  {row.primaryMetric === null && row.tbdLabel ? (
                    <>
                      <span>{row.deltaNote}</span>
                      <span className="paper-tbd-inline"> · {row.tbdLabel}</span>
                    </>
                  ) : (
                    row.deltaNote
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function renderResultsTable(
  key: string,
  ds: ParetoDataset,
  headingText: string,
  noteText: string,
  headingLevel: 'h2' | 'h3',
) {
  const HeadingTag = headingLevel;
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
              <th scope="col" className="num">Long PPL</th>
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
        {ds.status === 'val_preliminary'
          ? 'Validation split digest (SHA-256 prefix): '
          : 'Sealed split digest (SHA-256): '}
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
      author: [{ '@id': SITE_IDS.founder }, { '@id': SITE_IDS.organization }],
      publisher: { '@id': SITE_IDS.organization },
      about: [
        'Key-value cache compression',
        'Long-context language models',
        'All-buffer physical byte ledger',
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
        ds.status === 'val_preliminary'
          ? 'Preliminary 4K validation benchmark results comparing Context Folding against Full KV and KVMerger under strict 15.0% KV byte accounting and query-blind doc_then_query evaluation.'
          : 'Sealed blind_test benchmark results comparing Context Folding against O(1) and O(L) KV compression baselines under strict_byte_match=True and query-blind doc_then_query evaluation.',
      url: pageUrl,
      identifier: ds.splitDigest,
      creator: { '@id': SITE_IDS.organization },
      measurementTechnique: `strict_byte_match=True, query-blind doc_then_query, L=${ds.length ?? 4096}, N=${ds.sampleCount ?? 24}`,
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
          <StudioButton href="/papers" label="Back to Papers" direction="back" />
          <StudioButton href="/" label={site.name} />
        </nav>

        <header className="paper-header">
          <h1 className={`paper-title ${displayFont.className}`}>{PAPER_SHORT_TITLE}</h1>
          <p className="paper-subtitle">{PAPER_SUBTITLE}</p>
          <p className="paper-lead">
            Weight-frozen, query-blind KV cache compression under one all-buffer physical byte
            ledger (15% at 4K, 12.5% or 8x at 16K). Unified 4-bit RHT-Q4 real-token leaders with
            conserved counts and transactional replay reach 0.728 M4C on untouched N=64 Qwen2.5-3B
            4K (+8.7 pp over H2O-Q4+Replay), 0.531 on 16K RULER-6 with witness value residuals, and
            pure-CF 128K serving on 4x DGX Spark TP=4.
          </p>
          <dl className="paper-protocol" aria-label="Paper metadata and evaluation protocol">
            <div>
              <dt>Author</dt>
              <dd className="paper-protocol-author" data-testid="paper-author-slot">
                <span>
                  {PAPER_AUTHOR.name} ({PAPER_AUTHOR.affiliation})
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
                <span className="paper-protocol-muted">ERNIE-5.5 (TP=4)</span>
              </dd>
            </div>
            <div>
              <dt>Protocol</dt>
              <dd>N=64 confirmatory · all-buffer ledger (15% 4K / 12.5% 16K) · query-blind</dd>
            </div>
          </dl>
        </header>

        <Pareto3DClient data={contextFoldingParetoData} />

        {/* Confirmatory N=64 Results (Strict Uniform Hardware, All-Buffer Byte Ledger) */}
        <section
          id="confirmatory-results"
          className="paper-results paper-confirmatory-suite"
          aria-labelledby="confirmatory-suite-heading"
          data-testid="confirmatory-results"
        >
          <div className="paper-section-head">
            <h2
              id="confirmatory-suite-heading"
              className={`paper-section-title ${displayFont.className}`}
            >
              Confirmatory N=64 results
            </h2>
            <p className="paper-section-note">{CONFIRMATORY_PROTOCOL_SUMMARY}</p>
          </div>

          {CONFIRMATORY_N64_TABLES.slice(0, 3).map(renderConfirmatoryTable)}

          <aside
            className="paper-editorial-callout"
            aria-label="Core versus RULER-6 tradeoff"
            data-testid="core-vs-ruler-callout"
          >
            <span className="paper-callout-eyebrow">{CORE_VS_RULER_TRADEOFF.eyebrow}</span>
            <h3 className={`paper-callout-title ${displayFont.className}`}>
              {CORE_VS_RULER_TRADEOFF.title}
            </h3>
            <p className="paper-callout-body">{CORE_VS_RULER_TRADEOFF.body}</p>
          </aside>

          {CONFIRMATORY_N64_TABLES.slice(3).map(renderConfirmatoryTable)}
        </section>

        {/* Production Case Study: Pure Context Folding on 4x DGX Spark TP=4 (ERNIE-5.5) */}
        <section
          id="production-case-study"
          className="paper-results paper-case-study"
          aria-labelledby="production-case-heading"
          data-testid="production-case-study"
        >
          <div className="paper-section-head">
            <span className="paper-callout-eyebrow">
              {PRODUCTION_CASE_STUDY.systemName} · {PRODUCTION_CASE_STUDY.hardware} ·{' '}
              {PRODUCTION_CASE_STUDY.model}
            </span>
            <h2
              id="production-case-heading"
              className={`paper-section-title ${displayFont.className}`}
            >
              Production case study: Pure-CF ERNIE-5.5
            </h2>
            <p className="paper-section-note">{PRODUCTION_CASE_STUDY.summary}</p>
            <p className="paper-case-scope">{PRODUCTION_CASE_STUDY.scopeBadge}</p>
          </div>

          <dl className="paper-case-metrics" aria-label="Locked production metrics">
            {PRODUCTION_CASE_STUDY.lockedMetrics.map((metric) => (
              <div key={metric.id} className="paper-case-metric">
                <dt>{metric.label}</dt>
                <dd>{metric.value}</dd>
                <p className="paper-case-metric-detail">{metric.detail}</p>
              </div>
            ))}
          </dl>

          <div className="paper-table-scroll">
            <table className="paper-table" data-v09-table="ernie_table4_refresh">
              <thead>
                <tr>
                  <th scope="col">Matched Table 4 Metric</th>
                  <th scope="col" className="num">
                    Value
                  </th>
                  <th scope="col">Scope</th>
                </tr>
              </thead>
              <tbody>
                {PRODUCTION_CASE_STUDY.table4Slots.map((slot) => (
                  <tr key={slot.id} data-v09-row={slot.id}>
                    <td>
                      <div className="table-method-name">{slot.label}</div>
                    </td>
                    <td className="num">
                      {slot.value !== null ? (
                        slot.value
                      ) : (
                        <span className="paper-tbd-badge" title={slot.tbdLabel ?? 'TBD (final lock)'}>
                          TBD
                        </span>
                      )}
                    </td>
                    <td className="table-comparison-cell">
                      {slot.detail}
                      {slot.value === null && slot.tbdLabel && (
                        <span className="paper-tbd-inline"> · {slot.tbdLabel}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <MechanismDiagram headingClassName={displayFont.className} />

        <ConceptGuide headingClassName={displayFont.className} />

        {/* Earlier Sealed CFv2 Reference Tables backing the 3D Pareto Explorer */}
        {primaryCfv2Entries.map(([key, ds]) => {
          const meta = CFV2_SECTION_META[key];
          const heading = meta?.title ?? `Sealed CFv2 results (${ds.label})`;
          const note = meta?.note ?? `${ds.label} · Full KV ${ds.fullKvMib.toFixed(1)} MiB.`;
          return renderResultsTable(key, ds, heading, note, 'h2');
        })}

        {/* Earlier CFv1 Scaling Archive (collapsed with DecodeText + SSR-crawlable no-JS HTML) */}
        {archivedCfv1Entries.length > 0 && (
          <PaperDisclosure
            id="cfv1-scaling-archive"
            testId="cfv1-disclosure"
            eyebrow="EARLIER ARCHITECTURE · CFV1 SCALING ARCHIVE"
            title={`Earlier CFv1 scaling results (${archivedCfv1Entries.length} sealed runs)`}
            meta="Qwen2.5-7B (4K / 8K / 16K) · SmolLM2-1.7B (4K / 8K) · Archived prior to CFv2"
            openLabel={`Show ${archivedCfv1Entries.length} tables`}
            closeLabel={`Hide ${archivedCfv1Entries.length} tables`}
          >
            {archivedCfv1Entries.map(([key, ds]) => {
              const heading = CFV1_SECTION_TITLES[key] ?? `CFv1 scaling: ${ds.label}`;
              const note = `${ds.label} · Full KV ${ds.fullKvMib.toFixed(1)} MiB.`;
              return renderResultsTable(key, ds, heading, note, 'h3');
            })}
          </PaperDisclosure>
        )}

        <footer className="paper-footer">
          <nav className="paper-footer-links paper-nav-actions" aria-label="Footer navigation">
            <StudioButton href="/papers" label="Back to Papers" direction="back" />
            <StudioButton href="/" label={site.name} />
          </nav>
          <EmailCopy email={site.email} variant="click-reveal" />
        </footer>
      </div>
    </main>
  );
}
