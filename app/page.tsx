import type { Metadata } from 'next';
import { displayFont } from './fonts';
import EmailCopy from '@/components/EmailCopy';
import Letterhead from '@/components/Letterhead';
import StudioButton from '@/components/StudioButton';
import { site } from '@/lib/site';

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
    title: site.title,
    description: site.description,
  },
};

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${site.url}/#website`,
      name: site.name,
      alternateName: site.legalName,
      url: site.url,
      publisher: { '@id': `${site.url}/#organization` },
    },
    {
      '@type': 'Organization',
      '@id': `${site.url}/#organization`,
      name: site.name,
      legalName: site.legalName,
      alternateName: site.legalName,
      url: site.url,
      description: site.description,
      email: site.email,
    },
  ],
};

export default function HomePage() {
  return (
    <main className="letterhead">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }}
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
