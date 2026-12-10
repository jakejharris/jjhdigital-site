import type { Metadata } from 'next';
import Link from 'next/link';
import { displayFont } from '@/app/fonts';
import StudioButton from '@/components/StudioButton';
import { site } from '@/lib/site';

const pageTitle = `Papers | ${site.name}`;
const pageDescription =
  'Research notes and sealed evaluation specimens from JJH DIGITAL.';
const pageUrl = `${site.url}/papers`;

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
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: pageTitle,
    description: pageDescription,
  },
};

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  '@id': `${pageUrl}#collection`,
  name: 'JJH DIGITAL Papers',
  description: pageDescription,
  url: pageUrl,
  publisher: {
    '@type': 'Organization',
    '@id': `${site.url}/#organization`,
    name: site.name,
    legalName: site.legalName,
    url: site.url,
  },
  hasPart: [
    {
      '@type': 'ScholarlyArticle',
      name: 'Context Folding: Breaking the 3-Way KV Compression Tradeoff',
      url: `${site.url}/papers/context-folding`,
    },
  ],
};

export default function PapersIndexPage() {
  return (
    <main className="paper-sheet">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
        }}
      />
      <div className="paper-sheet-inner">
        <nav className="paper-nav" aria-label="Navigation">
          <StudioButton href="/" label="Back to JJH DIGITAL" direction="back" />
          <StudioButton href="/models" label="Models" />
        </nav>

        <header className="paper-header">
          <h1 className={`paper-title ${displayFont.className}`}>Papers</h1>
          <p className="paper-lead">
            Research notes and sealed evaluation specimens published by {site.name}.
          </p>
        </header>

        <section className="paper-index" aria-label="Published research">
          <ol className="paper-list">
            <li className="paper-list-item">
              <div className="paper-list-meta">
                <span className="voxel-dot is-hero" aria-hidden="true" />
                <span>Sealed blind_test · SmolLM2-1.7B &amp; Qwen2.5-3B · L=4096 · N=24</span>
              </div>
              <h2 className={`paper-list-title ${displayFont.className}`}>
                <Link href="/papers/context-folding" className="paper-list-link">
                  Context Folding: Breaking the 3-Way KV Compression Tradeoff
                </Link>
              </h2>
              <p className="paper-list-summary">
                O(1) key-value cache compression strictly Pareto-dominating all compressed baselines
                and O(L) Quest on both SmolLM2-1.7B MHA (7.80x compression, 99.1 MiB live KV, 41.7%
                retrieval, 38.5% aggregation) and Qwen2.5-3B GQA 8:1 (7.38x compression, 19.6 MiB
                live KV, 41.7% retrieval, 66.4% aggregation). Includes the interactive 3D Pareto
                frontier specimen and complete sealed tabular results.
              </p>
              <div className="paper-list-action">
                <Link href="/papers/context-folding" className="paper-inline-link">
                  <span>Open specimen</span>
                  <span className="voxel-arrow" aria-hidden="true">→</span>
                </Link>
              </div>
            </li>
          </ol>
        </section>

        <footer className="paper-footer">
          <span>{site.name}</span>
          <a href={`mailto:${site.email}`} className="paper-footer-link">
            {site.email}
          </a>
        </footer>
      </div>
    </main>
  );
}
