import type { Metadata } from 'next';
import { displayFont } from './fonts';
import EmailCopy from '@/components/EmailCopy';
import Letterhead from '@/components/Letterhead';
import StudioButton from '@/components/StudioButton';
import { site } from '@/lib/site';
import {
  SITE_IDS,
  founderPersonNode,
  organizationNode,
  serializeJsonLd,
} from '@/lib/structured-data';

export const metadata: Metadata = {
  title: site.title,
  description: site.description,
  alternates: {
    canonical: site.url,
  },
  openGraph: {
    title: site.title,
    description: site.description,
    siteName: site.name,
    url: site.url,
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    site: site.twitterHandle,
    creator: site.twitterHandle,
    title: site.title,
    description: site.description,
  },
};

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': SITE_IDS.website,
      name: site.name,
      alternateName: site.legalName,
      url: site.url,
      publisher: { '@id': SITE_IDS.organization },
    },
    organizationNode(),
    founderPersonNode(),
  ],
};

export default function HomePage() {
  return (
    <main className="letterhead">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <Letterhead
        baseFontClassName={displayFont.className}
        note={
          <div className="letterhead-note">
            {/* The body size follows the screen rules in DESIGN.md. */}
            <p>{site.description}</p>
          </div>
        }
        actions={
          <>
            <nav className="letterhead-nav" aria-label="Studio">
              <StudioButton href="/models" label="Models" />
              <StudioButton href="/papers" label="Papers" />
            </nav>
            <EmailCopy email={site.email} variant="click-reveal" />
          </>
        }
      />
    </main>
  );
}
