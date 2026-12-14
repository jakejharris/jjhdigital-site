import type { Metadata } from 'next';
import { bodyFont, displayFont } from '@/app/fonts';
import EmailCopy from '@/components/EmailCopy';
import PapersMasthead from '@/components/PapersMasthead';
import StudioButton from '@/components/StudioButton';
import { site } from '@/lib/site';
import { SITE_IDS, breadcrumbList, serializeJsonLd } from '@/lib/structured-data';

const PAPER_TITLE = 'Context Folding Compresses KV Caches';
const PAPER_PREVIEW_URL = 'https://zenodo.org/records/25174623/preview/context-folding.pdf';
const PAPER_DOI_URL = 'https://doi.org/10.5281/zenodo.25174623';
const PAPER_GITHUB_URL = 'https://github.com/jakejharris/context-folding';

const pageTitle = `Papers | ${site.name}`;
const pageDescription =
  'Research from JJH DIGITAL on the query-blind memory-quality frontier. Context Folding achieves 8x KV compression on Qwen2.5-3B at 16K without retraining.';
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
          url: PAPER_DOI_URL,
          sameAs: [PAPER_PREVIEW_URL, PAPER_GITHUB_URL],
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
                <a
                  href={PAPER_PREVIEW_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="paper-list-link"
                >
                  {PAPER_TITLE}
                </a>
              </h2>
              <div className="paper-summary">
                <p className="paper-intro-single">
                  Reduce KV cache usage <strong>6.7x to 8x</strong> without retraining while
                  increasing total context bandwidth, winning the memory-quality Pareto frontier on
                  sequestered benchmarks. In a separate 4-Spark C++/CUDA ERNIE-5.5 build, it raises
                  the 16-session context cap <strong>6.4x</strong> (262K vs. 40K) with{' '}
                  <strong>+20-39%</strong> faster 4-way decode-window throughput.
                </p>
              </div>
              <div className="paper-list-action">
                <StudioButton href={PAPER_PREVIEW_URL} label="Read paper" external />
                <StudioButton href={PAPER_GITHUB_URL} label="GitHub" external />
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
