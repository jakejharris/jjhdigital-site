import type { Metadata } from 'next';
import Link from 'next/link';
import { bodyFont, displayFont } from '@/app/fonts';
import EmailCopy from '@/components/EmailCopy';
import PapersMasthead from '@/components/PapersMasthead';
import StudioButton from '@/components/StudioButton';
import {
  CODE_REPO_URL,
  PAPER_PDF_URL,
  PAPER_TITLE,
  ZENODO_DOI_URL,
} from '@/lib/papers/context-folding-v09';
import { site } from '@/lib/site';
import { SITE_IDS, breadcrumbList, serializeJsonLd } from '@/lib/structured-data';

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

const articleSameAs = [ZENODO_DOI_URL, PAPER_PDF_URL, CODE_REPO_URL].filter(
  (url): url is string => Boolean(url),
);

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
          ...(articleSameAs.length > 0 ? { sameAs: articleSameAs } : {}),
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
              <p className="paper-list-meta">
                December 2026 · Research Monograph &amp; Interactive Walkthrough
              </p>
              <h2 className={`paper-list-title ${displayFont.className}`}>
                <Link href="/papers/context-folding" className="paper-list-link">
                  {PAPER_TITLE}
                </Link>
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
              <div className="paper-list-action paper-list-actions">
                <StudioButton href="/papers/context-folding" label="Read paper" />
                {PAPER_PDF_URL && <StudioButton href={PAPER_PDF_URL} label="PDF" external />}
                {ZENODO_DOI_URL && (
                  <StudioButton href={ZENODO_DOI_URL} label="Zenodo DOI" external />
                )}
                {CODE_REPO_URL && <StudioButton href={CODE_REPO_URL} label="GitHub" external />}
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
