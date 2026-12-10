import type { Metadata } from 'next';
import Link from 'next/link';
import { displayFont } from '@/app/fonts';
import Pareto3DClient from '@/components/papers/Pareto3DClient';
import {
  contextFoldingParetoData,
  groupLabel,
  percentOfFullKv,
} from '@/lib/papers/context-folding-data';
import { site } from '@/lib/site';

const pageTitle = `Context Folding | ${site.name}`;
const pageDescription =
  'Sealed blind_test 3D Pareto frontier for Context Folding on SmolLM2-1.7B (L=4096, N=24, strict_byte_match=True): 7.80x KV compression, 41.7% exact retrieval, 38.5% distributed aggregation in 99.1 MiB live KV RAM.';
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

const datasetKey = Object.keys(contextFoldingParetoData.datasets)[0];
const primaryDataset = contextFoldingParetoData.datasets[datasetKey];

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
    {
      '@type': 'Dataset',
      '@id': `${pageUrl}#dataset`,
      name: primaryDataset.label,
      description:
        'Sealed blind_test benchmark results comparing Context Folding against O(1) and O(L) KV compression baselines under strict_byte_match=True and query-blind doc_then_query evaluation.',
      url: pageUrl,
      identifier: primaryDataset.splitDigest,
      creator: {
        '@type': 'Organization',
        '@id': `${site.url}/#organization`,
        name: site.name,
        url: site.url,
      },
      measurementTechnique: 'strict_byte_match=True, query-blind doc_then_query, L=4096, N=24',
    },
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
          <p className="paper-kicker">
            <span className="voxel-dot is-hero" aria-hidden="true" />
            <span>Research Specimen · Sealed blind_test</span>
          </p>
          <h1 className={`paper-title ${displayFont.className}`}>Context Folding</h1>
          <p className="paper-subtitle">{contextFoldingParetoData.title}</p>
          <p className="paper-lead">
            Sealed blind_test results on SmolLM2-1.7B; Qwen2.5-3B confirmatory sweep in progress;
            full paper draft forthcoming. Under query-blind doc_then_query evaluation with
            strict_byte_match=True at L=4096 (N=24), Context Folding reaches 7.80x KV compression
            (99.1 MiB live KV), 41.7% exact retrieval, and 38.5% distributed aggregation while
            remaining O(1) flat to 1M tokens.
          </p>
          <dl className="paper-protocol" aria-label="Evaluation protocol">
            <div>
              <dt>Model</dt>
              <dd>SmolLM2-1.7B (Full MHA)</dd>
            </div>
            <div>
              <dt>Protocol</dt>
              <dd>L=4096 · N=24 · strict_byte_match=True · query-blind</dd>
            </div>
            <div>
              <dt>Split digest</dt>
              <dd className="paper-digest">{primaryDataset.splitDigest.slice(0, 16)}</dd>
            </div>
          </dl>
        </header>

        <Pareto3DClient data={contextFoldingParetoData} />

        {/* Complete SSR Editorial Results Table (100% readable & crawlable without JS or WebGL) */}
        <section className="paper-results" aria-labelledby="results-heading">
          <div className="paper-section-head">
            <h2 id="results-heading" className={`paper-section-title ${displayFont.className}`}>
              Sealed blind_test results
            </h2>
            <p className="paper-section-note">
              {primaryDataset.label}. Higher is better for Compression, Retrieval, Aggregation,
              and 4-Task Macro. Lower is better for Live KV RAM and Long PPL. Full KV oracle uses{' '}
              {primaryDataset.fullKvMib.toFixed(1)} MiB at L=4096.
            </p>
          </div>

          <div className="paper-table-scroll">
            <table className="paper-table">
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
                {primaryDataset.points.map((pt) => (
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
                        {percentOfFullKv(pt.memMib, primaryDataset.fullKvMib)}
                      </span>
                    </td>
                    <td className="num">{pt.macro.toFixed(1)}%</td>
                    <td className="num">{pt.ppl.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="paper-digest-full">
            Sealed split digest (SHA-256): <code>{primaryDataset.splitDigest}</code>
          </p>
        </section>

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
          <a href={`mailto:${site.email}`} className="paper-footer-link">
            {site.email}
          </a>
        </footer>
      </div>
    </main>
  );
}
