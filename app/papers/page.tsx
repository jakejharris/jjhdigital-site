import type { Metadata } from 'next';
import Link from 'next/link';
import { bodyFont, displayFont } from '@/app/fonts';
import EmailCopy from '@/components/EmailCopy';
import PapersMasthead from '@/components/PapersMasthead';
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
      name: 'Folding KV Caches into Fixed Memory without Retraining',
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
          <StudioButton href="/" label="Back to JJH DIGITAL" direction="back" iconOnly />
          <StudioButton href="/models" label="Models" />
        </nav>

        <header className="paper-header">
          <PapersMasthead
            displayFontClassName={displayFont.className}
            bodyFontClassName={bodyFont.className}
          />
        </header>

        <section className="paper-index" aria-label="Published research">
          <ol className="paper-list">
            <li className="paper-list-item">
              <h2 className={`paper-list-title ${displayFont.className}`}>
                <Link href="/papers/context-folding" className="paper-list-link">
                  Folding KV Caches into Fixed Memory without Retraining
                </Link>
              </h2>
              <p className="paper-list-summary">
                Context Folding delivers zero-parameter KV cache compression in fixed memory,
                evaluated on sealed query-blind benchmarks across 4K to 16K context. Reaches 78.0%
                macro accuracy at 7.19x compression (4K) and 64.9% at 8.19x (16K), outperforming
                prior O(1) baselines by 2x to 3.7x without retraining.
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
