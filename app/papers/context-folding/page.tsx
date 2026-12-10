import type { Metadata } from 'next';
import Link from 'next/link';
import { displayFont } from '@/app/fonts';
import EmailCopy from '@/components/EmailCopy';
import ConceptGuide from '@/components/papers/ConceptGuide';
import MechanismDiagram from '@/components/papers/MechanismDiagram';
import Pareto3DClient from '@/components/papers/Pareto3DClient';
import {
  MODEL_LINKS,
  PAPER_PDF_URL,
  contextFoldingParetoData,
  groupLabel,
  percentOfFullKv,
} from '@/lib/papers/context-folding-data';
import { site } from '@/lib/site';

const pageTitle = `Context Folding | ${site.name}`;
const pageDescription =
  'Sealed blind_test 3D Pareto frontier for Context Folding 2.0 (7.19x 4K: 78.0% macro, 100% S-NIAH; 8.19x 16K: 64.9% macro) and v1 scaling across Qwen2.5-3B, Qwen2.5-7B, and SmolLM2-1.7B.';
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
    title: pageTitle,
    description: pageDescription,
  },
};

const datasetEntries = Object.entries(contextFoldingParetoData.datasets);

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'ScholarlyArticle',
      '@id': `${pageUrl}#article`,
      headline: 'Context Folding: Breaking the 3-Way KV Compression Tradeoff',
      description: pageDescription,
      url: pageUrl,
      inLanguage: 'en',
      author: {
        '@type': 'Organization',
        '@id': `${site.url}/#organization`,
        name: site.name,
        legalName: site.legalName,
        url: site.url,
      },
      publisher: {
        '@type': 'Organization',
        '@id': `${site.url}/#organization`,
        name: site.name,
        legalName: site.legalName,
        url: site.url,
      },
      about: [
        'Key-value cache compression',
        'Long-context language models',
        'Pareto frontier evaluation',
      ],
    },
    ...datasetEntries.map(([key, ds]) => ({
      '@type': 'Dataset',
      '@id': `${pageUrl}#dataset-${key}`,
      name: ds.label,
      description:
        ds.status === 'val_preliminary'
          ? 'Preliminary 4K validation benchmark results comparing Context Folding 2.0 (CF2) variants against Full KV and KVMerger under strict 15.0% KV byte accounting and query-blind doc_then_query evaluation.'
          : 'Sealed blind_test benchmark results comparing Context Folding against O(1) and O(L) KV compression baselines under strict_byte_match=True and query-blind doc_then_query evaluation.',
      url: pageUrl,
      identifier: ds.splitDigest,
      creator: {
        '@type': 'Organization',
        '@id': `${site.url}/#organization`,
        name: site.name,
        url: site.url,
      },
      measurementTechnique: `strict_byte_match=True, query-blind doc_then_query, L=${ds.length ?? 4096}, N=${ds.sampleCount ?? 24}`,
    })),
  ],
};

export default function ContextFoldingPaperPage() {
  return (
    <main className="paper-sheet">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
        }}
      />
      <div className="paper-sheet-inner">
        <nav className="paper-nav" aria-label="Breadcrumb">
          <Link href="/" className="paper-back-link">
            <span className="voxel-arrow" aria-hidden="true">←</span>
            <span>{site.name}</span>
          </Link>
          <span className="paper-nav-sep" aria-hidden="true">/</span>
          <Link href="/papers" className="paper-back-link">
            <span>Papers</span>
          </Link>
        </nav>

        <header className="paper-header">
          <h1 className={`paper-title ${displayFont.className}`}>Context Folding</h1>
          <p className="paper-subtitle">{contextFoldingParetoData.title}</p>
          <p className="paper-lead">
            Sealed blind_test results under strict measured bytes and zero-leakage doc_then_query
            evaluation across L=4096 (N=24), L=8192 (N=16), and L=16384 (N=12); Paper v02 draft
            forthcoming. Context Folding 2.0 packs 4-bit Hadamard KV mass storage, document-only
            quenched Fenton-Wilkinson + 4-band Bessel readout, and pinned atoms-win replay with
            zero learned parameters, lifting sealed 4K macro to 78.0% (7.19x, 2.0x v1, 3.7x
            KVMerger; p&lt;=0.037 across 5/5 tasks) and 16K macro to 64.9% (8.19x, 2.3x v1, 3.5x
            KVMerger) while transferring zero-shot to full MHA SmolLM2-1.7B (100% S-NIAH, 5.90 PPL).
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
                    <span className="voxel-arrow" aria-hidden="true">↗</span>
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
                  href={MODEL_LINKS.qwen2_5_7b.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="paper-protocol-link"
                >
                  <span>{MODEL_LINKS.qwen2_5_7b.name}</span>
                  <span className="voxel-arrow" aria-hidden="true">↗</span>
                </a>
                <span className="paper-protocol-note">({MODEL_LINKS.qwen2_5_7b.architecture})</span>
                <span aria-hidden="true">·</span>
                <a
                  href={MODEL_LINKS.qwen2_5_3b.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="paper-protocol-link"
                >
                  <span>{MODEL_LINKS.qwen2_5_3b.name}</span>
                  <span className="voxel-arrow" aria-hidden="true">↗</span>
                </a>
                <span className="paper-protocol-note">({MODEL_LINKS.qwen2_5_3b.architecture})</span>
                <span aria-hidden="true">·</span>
                <a
                  href={MODEL_LINKS.smollm2_1_7b.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="paper-protocol-link"
                >
                  <span>{MODEL_LINKS.smollm2_1_7b.name}</span>
                  <span className="voxel-arrow" aria-hidden="true">↗</span>
                </a>
                <span className="paper-protocol-note">({MODEL_LINKS.smollm2_1_7b.architecture})</span>
              </dd>
            </div>
            <div>
              <dt>Protocol</dt>
              <dd>L=4096 (N=24), L=8192 (N=16) &amp; L=16384 (N=12) · strict_byte_match=True · query-blind</dd>
            </div>
            <div>
              <dt>Split digests</dt>
              <dd className="paper-digest">
                {datasetEntries.map(([, ds]) => ds.splitDigest.slice(0, 12)).join(' · ')}
              </dd>
            </div>
          </dl>
        </header>

        <Pareto3DClient data={contextFoldingParetoData} />

        <MechanismDiagram headingClassName={displayFont.className} />

        <ConceptGuide headingClassName={displayFont.className} />

        {/* Complete SSR Editorial Results Tables (100% readable & crawlable without JS or WebGL) */}
        {datasetEntries.map(([key, ds], index) => (
          <section
            key={key}
            className="paper-results"
            aria-labelledby={`results-heading-${key}`}
          >
            <div className="paper-section-head">
              <h2
                id={`results-heading-${key}`}
                className={`paper-section-title ${displayFont.className}`}
              >
                {index === 0
                  ? 'Sealed blind_test results'
                  : ds.status === 'val_preliminary'
                    ? 'Preliminary Context Folding 2.0 (val split) results'
                    : (ds.length ?? 4096) >= 16384
                      ? 'Long-context (16K) sealed blind_test results'
                      : (ds.length ?? 4096) >= 8192
                        ? 'Long-context (8K) sealed blind_test results'
                        : 'Confirmatory sealed blind_test results'}
              </h2>
              <p className="paper-section-note">
                {ds.label}. Higher is better for Compression, Retrieval, Aggregation,
                and 4-Task Macro. Lower is better for Live KV RAM and Long PPL. Full KV oracle uses{' '}
                {ds.fullKvMib.toFixed(1)} MiB at L={ds.length ?? 4096}.
              </p>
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
        ))}

        <footer className="paper-footer">
          <div className="paper-footer-links">
            <Link href="/papers" className="paper-footer-link">
              All papers
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/" className="paper-footer-link">
              {site.name}
            </Link>
          </div>
          <EmailCopy email={site.email} variant="click-reveal" />
        </footer>
      </div>
    </main>
  );
}
