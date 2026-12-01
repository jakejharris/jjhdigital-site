import type { Metadata } from 'next';
import Link from 'next/link';
import { displayFont } from './fonts';
import EmailCopy from '@/components/EmailCopy';
import Letterhead from '@/components/Letterhead';
import { buildPageMetadata, jsonLd, organizationNode, site, websiteNode } from '@/lib/site';

export const metadata: Metadata = buildPageMetadata({
  title: site.title,
  description: site.description,
  path: '/',
});

const structuredData = jsonLd(websiteNode, organizationNode);

export default function HomePage() {
  return (
    <main className="letterhead">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: structuredData }}
      />
      <Letterhead baseFontClassName={displayFont.className}>
        <div className="letterhead-note">
          {/* The body size follows the screen rules in DESIGN.md. */}
          <p>
            Founded by <a href={site.founder.url}>{site.founder.name}</a> in{' '}
            {site.location.city}, {site.legalName} builds AI and agent systems,
            local LLM inference infrastructure, and full-stack Next.js web products.
          </p>
        </div>
        <div className="letterhead-contact">
          <EmailCopy email={site.email} />
        </div>
        <nav className="letterhead-nav" aria-label="Primary">
          {site.navigation.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
      </Letterhead>
    </main>
  );
}
