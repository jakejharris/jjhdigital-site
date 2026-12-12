import type { Metadata } from 'next';
import Link from 'next/link';
import { bodyFont, displayFont } from '@/app/fonts';
import EmailCopy from '@/components/EmailCopy';
import PapersMasthead from '@/components/PapersMasthead';
import StudioButton from '@/components/StudioButton';
import { PAPER_TITLE } from '@/lib/papers/context-folding-v09';
import { site } from '@/lib/site';
import { SITE_IDS, breadcrumbList, serializeJsonLd } from '@/lib/structured-data';

const pageTitle = `Papers | ${site.name}`;
const pageDescription =
  'Research papers and confirmatory N=64 evaluations from JJH DIGITAL, featuring Context Folding: Smaller KV Caches Without Retraining across Qwen2.5-3B, SmolLM2-1.7B, and ERNIE-5.5.';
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
          name: PAPER_TITLE,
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
                  {PAPER_TITLE}
                </Link>
              </h2>
              <p className="paper-list-summary">
                Weight-frozen, query-blind KV cache compression under one all-buffer physical byte
                ledger (15% at 4K, 12.5% or 8x at 16K). On untouched N=64 confirmatory splits,
                CF-Count-Realloc reaches 0.728 M4C at 4K (+8.7 pp over H2O-Q4+Replay),
                CF-Witness+Val reaches 0.531 on 16K RULER-6, and pure Context Folding scales to
                128K recovery serving on 4x DGX Spark TP=4.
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
