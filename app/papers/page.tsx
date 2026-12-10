import type { Metadata } from 'next';
import Link from 'next/link';
import { bodyFont, displayFont } from '@/app/fonts';
import EmailCopy from '@/components/EmailCopy';
import PapersMasthead from '@/components/PapersMasthead';
import StudioButton from '@/components/StudioButton';
import { site } from '@/lib/site';
import { SITE_IDS, breadcrumbList, serializeJsonLd } from '@/lib/structured-data';

const pageTitle = `Papers | ${site.name}`;
const pageDescription =
  'Research papers and sealed blind-test evaluations from JJH DIGITAL, featuring Context Folding O(1) KV cache compression across Qwen2.5-7B, Qwen2.5-3B, and SmolLM2-1.7B.';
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
    site: site.twitterHandle,
    creator: site.twitterHandle,
    title: pageTitle,
    description: pageDescription,
  },
};

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'CollectionPage',
      '@id': `${pageUrl}#collection`,
      name: 'JJH DIGITAL Papers',
      description: pageDescription,
      url: pageUrl,
      isPartOf: { '@id': SITE_IDS.website },
      publisher: {
        '@type': 'Organization',
        '@id': SITE_IDS.organization,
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
    },
    breadcrumbList(pageUrl, [
      { name: site.name, item: site.url },
      { name: 'Papers', item: pageUrl },
    ]),
  ],
};

export default function PapersIndexPage() {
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
