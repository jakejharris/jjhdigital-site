import type { Metadata } from 'next';
import Link from 'next/link';
import { displayFont } from '@/app/fonts';
import SubpageShell from '@/components/SubpageShell';
import {
  absoluteUrl,
  breadcrumbNode,
  buildPageMetadata,
  jsonLd,
  organizationNode,
  site,
} from '@/lib/site';
import { caseStudies } from '@/lib/work';

const title = 'Work & Case Studies | JJH DIGITAL LLC';
const description =
  'Selected case studies from JJH DIGITAL LLC and founder Jake Harris: Apres Surf Club, AdventureGenie, and JSPARK3 local LLM inference.';

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: '/work',
});

const structuredData = jsonLd(
  organizationNode,
  breadcrumbNode([
    { name: site.name, path: '/' },
    { name: 'Work', path: '/work' },
  ]),
  {
    '@type': 'CollectionPage',
    '@id': `${absoluteUrl('/work')}#collection`,
    url: absoluteUrl('/work'),
    name: title,
    description,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: caseStudies.map((study, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: absoluteUrl(`/work/${study.slug}`),
        name: study.name,
      })),
    },
  },
);

export default function WorkIndexPage() {
  return (
    <SubpageShell
      currentPath="/work"
      kicker="Selected projects"
      title="Work"
      lead="Real systems shipped in production: custom membership platforms, AI consumer products, and multi-node open-weight inference."
      structuredData={structuredData}
    >
      <div className="sheet-sections">
        {caseStudies.map((study) => (
          <section key={study.slug} className="sheet-section sheet-work-entry">
            <p className="sheet-meta">
              {study.category} · {study.period}
            </p>
            <h2 className={`sheet-heading ${displayFont.className}`}>
              <Link href={`/work/${study.slug}`}>{study.name}</Link>
            </h2>
            <p className="sheet-copy">{study.summary}</p>
            <p className="sheet-meta">{study.stack.join(' · ')}</p>
            <p className="sheet-action-row">
              <Link href={`/work/${study.slug}`}>Read case study</Link>
              <a href={study.technicalUrl}>{study.technicalLabel}</a>
            </p>
          </section>
        ))}
      </div>
    </SubpageShell>
  );
}
