import type { Metadata } from 'next';
import Link from 'next/link';
import { displayFont } from '@/app/fonts';
import EmailCopy from '@/components/EmailCopy';
import StudioButton from '@/components/StudioButton';
import { site } from '@/lib/site';

const pageTitle = `Papers | ${site.name}`;
const pageDescription =
  'Research notes and evaluations from JJH DIGITAL.';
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
        <nav className="paper-nav paper-nav-actions" aria-label="Navigation">
          <StudioButton href="/" label="Back to JJH DIGITAL" direction="back" />
          <StudioButton href="/models" label="Models" />
        </nav>

        <header className="paper-header">
          <h1 className={`paper-title ${displayFont.className}`}>Papers</h1>
          <p className="paper-lead">
            Research notes and evaluations published by {site.name}.
          </p>
        </header>

        <section className="paper-index" aria-label="Published research">
          <ol className="paper-list">
            <li className="paper-list-item">
              <div className="paper-list-meta">
                <span>Qwen2.5-7B, Qwen2.5-3B &amp; SmolLM2-1.7B · Sealed blind_test · 4K, 8K &amp; 16K</span>
              </div>
              <h2 className={`paper-list-title ${displayFont.className}`}>
                <Link href="/papers/context-folding" className="paper-list-link">
                  Context Folding: Breaking the 3-Way KV Compression Tradeoff
                </Link>
              </h2>
              <p className="paper-list-summary">
                O(1) key-value cache compression evaluated across three model scales: Qwen2.5-7B
                GQA 7:1 (7.37x, 30.5 MiB, 77.2% agg at 4K; #1 O(1) macro at 8K; 50.0% S-NIAH at
                16K), Qwen2.5-3B GQA 8:1 (7.38x, 19.6 MiB, 66.4% agg), and SmolLM2-1.7B MHA
                (7.80x, 99.1 MiB, 38.5% agg). Includes the interactive 3D Pareto frontier and all
                six sealed tabular runs.
              </p>
              <div className="paper-list-action">
                <StudioButton href="/papers/context-folding" label="Read paper" />
              </div>
            </li>
          </ol>
        </section>

        <footer className="paper-footer">
          <span className="paper-footer-brand">{site.name}</span>
          <EmailCopy email={site.email} variant="click-reveal" />
        </footer>
      </div>
    </main>
  );
}
