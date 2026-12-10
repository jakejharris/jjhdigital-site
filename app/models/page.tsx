import type { Metadata } from 'next';
import { bodyFont, displayFont } from '../fonts';
import ModelsMasthead from '@/components/ModelsMasthead';
import StudioButton from '@/components/StudioButton';
import { site } from '@/lib/site';
import { SITE_IDS, breadcrumbList, serializeJsonLd } from '@/lib/structured-data';

const pageTitle = `Models | ${site.name}`;
const pageDescription =
  'Model releases, open-weights evaluations, and custom inference systems from JJH DIGITAL.';
const pageUrl = `${site.url}/models`;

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
      name: 'JJH DIGITAL Models',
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
    },
    breadcrumbList(pageUrl, [
      { name: site.name, item: site.url },
      { name: 'Models', item: pageUrl },
    ]),
  ],
};

export default function ModelsPage() {
  return (
    <main className="letterhead">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <section className="letterhead-content">
        <ModelsMasthead
          displayFontClassName={displayFont.className}
          bodyFontClassName={bodyFont.className}
        />
        <div className="letterhead-note">
          <p>Models from {site.name} are coming soon. This sheet will list our releases, evaluations, and weights.</p>
        </div>
        <nav className="stub-actions" aria-label="Navigation">
          <StudioButton href="/" label="Back to JJH DIGITAL" direction="back" iconOnly />
          <StudioButton href="/papers" label="Papers" />
        </nav>
      </section>
    </main>
  );
}
