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
  PAPER_SHORT_TITLE,
  PAPER_SUBTITLE,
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
  'Context Folding shrinks the working notes an AI model keeps as it reads, on existing models with no retraining. Locked confirmatory results (64 items per task) at 4K and 16K tokens.';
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
    title: 'v05 development: CFv2 4K',
    note: 'v05 development reference · Qwen2.5-3B (GQA 8:1) · N=24 · L=4096 · Full KV 144.4 MiB.',
  },
  qwen2_5_3b_16k: {
    title: 'v05 development: CFv2 16K',
    note: 'v05 development reference · Qwen2.5-3B (GQA 8:1) · N=12 · L=16384 · Full KV 576.5 MiB.',
  },
};

const CFV1_SECTION_TITLES: Record<string, string> = {
  qwen2_5_7b: 'v05 development CFv1: Qwen2.5-7B (4K)',
  qwen2_5_7b_8k: 'v05 development CFv1: Qwen2.5-7B (8K)',
  qwen2_5_7b_16k: 'v05 development CFv1: Qwen2.5-7B (16K)',
  smollm2_1_7b: 'v05 development CFv1: SmolLM2-1.7B-Instruct (4K)',
  smollm2_1_7b_8k: 'v05 development CFv1: SmolLM2-1.7B-Instruct (8K)',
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
          ? 'v05 development split digest (SHA-256): '
          : 'v05 development split ID (16-char digest prefix): '}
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
          : 'v05 development benchmark comparing Context Folding against capped and uncompressed O(L) KV baselines under strict byte matching and query-blind doc_then_query evaluation.',
      url: pageUrl,
      identifier: ds.splitDigest,
      creator: { '@id': SITE_IDS.organization },
      measurementTechnique:
        ds.status === 'confirmatory_locked'
          ? `confirmatory confirm_v08, per_session_byte_cap=True, query-blind doc_then_query, L=${ds.length ?? 16384}, N=${ds.sampleCount ?? 64}`
          : `v05 development, strict_byte_match=True, query-blind doc_then_query, L=${ds.length ?? 4096}, N=${ds.sampleCount ?? 24}`,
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
          <p className="paper-subtitle">{PAPER_SUBTITLE}</p>
          <p className="paper-lead">
            AI models keep working notes on everything they read. Context Folding shrinks those
            notes up to 8x on existing models, with no retraining: it folds similar notes into one
            real example with a count, and keeps a small index for re-reading a passage when a
            question needs it. Protocol and locked confirmatory results (64 items per task) are
            below.
          </p>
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
              {PRODUCTION_CASE_STUDY.systemName} · {PRODUCTION_CASE_STUDY.hardware} ·{' '}
              <a
                href={PRODUCTION_CASE_STUDY.modelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="paper-protocol-link"
              >
                <span>{PRODUCTION_CASE_STUDY.model}</span>
                <span className="voxel-arrow" aria-hidden="true">{'↗\uFE0E'}</span>
              </a>{' '}
              · {PRODUCTION_CASE_STUDY.buildRef}
            </span>
            <h2
              id="production-case-heading"
              className={`paper-section-title ${displayFont.className}`}
            >
              Pure-CF ERNIE-5.5 matched benchmark
            </h2>
            <p className="paper-section-note">
              This is a hardware check: the folding code on its own, running{' '}
              <a
                href={PRODUCTION_CASE_STUDY.modelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="paper-protocol-link"
              >
                <span>{PRODUCTION_CASE_STUDY.model}</span>
                <span className="voxel-arrow" aria-hidden="true">{'↗\uFE0E'}</span>
              </a>{' '}
              across four machines. The plate keeps three things apart: how the system was set up,
              the short verbatim recall check, and matched throughput and recall benchmarks against
              standard BF16.
            </p>
            <p className="paper-case-scope">{PRODUCTION_CASE_STUDY.scopeBadge}</p>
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
                  Configured S=16 / CAP=262K live ceiling paired with a 128K TP-striped recovery
                  archive across 4 ranks (TP_SHARD_COMPACT=1; zero general MLA/mHC engine speedups
                  mixed in). Process overhead, snapshots, scratch, and peak VRAM remain separate.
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
              <p className="ernie-zone-note">{PRODUCTION_CASE_STUDY.matchedWavesNote}</p>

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
            </div>
          </div>
        </section>

        <MechanismDiagram headingClassName={displayFont.className} />

        <ConceptGuide headingClassName={displayFont.className} />

        <div className="paper-backmatter">
          {/* v05 Pre-Registration Development Reference Tables backing the 3D Pareto Explorer */}
          {primaryCfv2Entries.map(([key, ds]) => {
            const meta = CFV2_SECTION_META[key];
            const heading = meta?.title ?? `v05 development (${ds.label})`;
            const note = meta?.note ?? `${ds.label} · Full KV ${ds.fullKvMib.toFixed(1)} MiB.`;
            return renderResultsTable(key, ds, heading, note, 'h2');
          })}

          {/* v05 Pre-Registration CFv1 Scaling Archive (collapsed with DecodeText + SSR-crawlable no-JS HTML) */}
          {archivedCfv1Entries.length > 0 && (
            <PaperDisclosure
              id="cfv1-scaling-archive"
              testId="cfv1-disclosure"
              eyebrow="V05 DEVELOPMENT ARCHIVE · CFV1"
              title={`v05 development CFv1 scaling (${archivedCfv1Entries.length} runs)`}
              meta="Qwen2.5-7B (4K / 8K / 16K) · SmolLM2-1.7B-Instruct (4K / 8K) · Archived prior to CFv2"
              openLabel={`Show ${archivedCfv1Entries.length} tables`}
              closeLabel={`Hide ${archivedCfv1Entries.length} tables`}
            >
              {archivedCfv1Entries.map(([key, ds]) => {
                const heading = CFV1_SECTION_TITLES[key] ?? `v05 development CFv1: ${ds.label}`;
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
