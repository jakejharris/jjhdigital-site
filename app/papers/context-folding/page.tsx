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
  PAPER_PDF_URL,
  contextFoldingParetoData,
  groupLabel,
  percentOfFullKv,
  type ParetoDataset,
} from '@/lib/papers/context-folding-data';
import { site } from '@/lib/site';
import {
  SITE_IDS,
  breadcrumbList,
  founderPersonNode,
  organizationNode,
  serializeJsonLd,
} from '@/lib/structured-data';

const pageTitle = `Folding KV Caches into Fixed Memory without Retraining | ${site.name}`;
const pageDescription =
  'Sealed blind_test 3D Pareto frontier for Context Folding (CFv2 7.19x 4K: 78.0% macro, 100% S-NIAH; 8.19x 16K: 64.9% macro) and CFv1 scaling across Qwen2.5-3B, Qwen2.5-7B, and SmolLM2-1.7B.';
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
    note: 'Qwen2.5-3B (GQA 8:1) · Sealed blind_test · N=24 · L=4096 · Full KV 144.4 MiB.',
  },
  qwen2_5_3b_16k: {
    title: 'Sealed CFv2 16K results',
    note: 'Qwen2.5-3B (GQA 8:1) · Sealed blind_test · N=12 · L=16384 · Full KV 576.5 MiB.',
  },
};

const CFV1_SECTION_TITLES: Record<string, string> = {
  qwen2_5_7b: 'CFv1 scaling: Qwen2.5-7B (4K)',
  qwen2_5_7b_8k: 'CFv1 scaling: Qwen2.5-7B (8K)',
  qwen2_5_7b_16k: 'CFv1 scaling: Qwen2.5-7B (16K)',
  smollm2_1_7b: 'CFv1 scaling: SmolLM2-1.7B (4K)',
  smollm2_1_7b_8k: 'CFv1 scaling: SmolLM2-1.7B (8K)',
};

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
      headline: 'Folding KV Caches into Fixed Memory without Retraining',
      description: pageDescription,
      url: pageUrl,
      inLanguage: 'en',
      author: [{ '@id': SITE_IDS.founder }, { '@id': SITE_IDS.organization }],
      publisher: { '@id': SITE_IDS.organization },
      about: [
        'Key-value cache compression',
        'Long-context language models',
        'Pareto frontier evaluation',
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
          <h1 className={`paper-title ${displayFont.className}`}>Context Folding</h1>
          <p className="paper-subtitle">{contextFoldingParetoData.title}</p>
          <p className="paper-lead">
            Zero-parameter KV cache compression evaluated on sealed query-blind benchmarks. Context
            Folding reaches 78.0% macro at 7.19x compression (4K) and 64.9% at 8.19x (16K), beating
            prior O(1) baselines by 2x to 3.7x.
          </p>
          <dl className="paper-protocol" aria-label="Evaluation protocol">
            <div>
              <dt>Paper</dt>
              <dd data-testid="paper-link-slot">
                {PAPER_PDF_URL ? (
                  <a
                    href={PAPER_PDF_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="paper-protocol-link"
                  >
                    <span>Paper PDF</span>
                    <span className="voxel-arrow" aria-hidden="true">{'↗\uFE0E'}</span>
                  </a>
                ) : (
                  <span className="paper-protocol-muted">Paper (PDF forthcoming)</span>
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
                  href={MODEL_LINKS.qwen2_5_7b.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="paper-protocol-link"
                >
                  <span>{MODEL_LINKS.qwen2_5_7b.name}</span>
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
              </dd>
            </div>
            <div>
              <dt>Protocol</dt>
              <dd>4K / 8K / 16K · strict bytes · query-blind</dd>
            </div>
          </dl>
        </header>

        <Pareto3DClient data={contextFoldingParetoData} />

        <MechanismDiagram headingClassName={displayFont.className} />

        <ConceptGuide headingClassName={displayFont.className} />

        {/* Primary CFv2 Sealed Results Tables (expanded directly on the page) */}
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
