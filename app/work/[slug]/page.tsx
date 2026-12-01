import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { displayFont } from '@/app/fonts';
import SubpageShell from '@/components/SubpageShell';
import {
  absoluteUrl,
  breadcrumbNode,
  buildPageMetadata,
  founderPersonNode,
  jsonLd,
  organizationId,
  organizationNode,
  site,
} from '@/lib/site';
import { caseStudies, getCaseStudy } from '@/lib/work';

export function generateStaticParams() {
  return caseStudies.map((study) => ({ slug: study.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const study = getCaseStudy(slug);
  if (!study) return {};

  return buildPageMetadata({
    title: study.metaTitle,
    description: study.metaDescription,
    path: `/work/${study.slug}`,
  });
}

export default async function CaseStudyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const study = getCaseStudy(slug);
  if (!study) notFound();

  const url = absoluteUrl(`/work/${study.slug}`);
  const structuredData = jsonLd(
    organizationNode,
    breadcrumbNode([
      { name: site.name, path: '/' },
      { name: 'Work', path: '/work' },
      { name: study.name, path: `/work/${study.slug}` },
    ]),
    {
      '@type': 'Article',
      '@id': `${url}#article`,
      url,
      headline: `${study.name}: ${study.headline}`,
      description: study.metaDescription,
      dateModified: study.lastModified,
      author: { '@id': founderPersonNode['@id'] },
      publisher: { '@id': organizationId },
      mainEntityOfPage: url,
    },
  );

  return (
    <SubpageShell
      currentPath="/work"
      kicker={`${study.category} · ${study.period}`}
      title={study.name}
      lead={study.headline}
      structuredData={structuredData}
    >
      <div className="sheet-sections">
        <section className="sheet-section">
          <h2 className={`sheet-heading ${displayFont.className}`}>Key outcomes</h2>
          <ul className="sheet-list">
            {study.outcomes.map((outcome) => (
              <li key={outcome}>{outcome}</li>
            ))}
          </ul>
        </section>

        {study.sections.map((section) => (
          <section key={section.heading} className="sheet-section">
            <h2 className={`sheet-heading ${displayFont.className}`}>{section.heading}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="sheet-copy">
                {paragraph}
              </p>
            ))}
          </section>
        ))}

        <section className="sheet-section">
          <h2 className={`sheet-heading ${displayFont.className}`}>Stack & links</h2>
          <p className="sheet-copy">{study.stack.join(', ')}.</p>
          <p className="sheet-action-row">
            <a href={study.technicalUrl}>{study.technicalLabel}</a>
            {study.liveUrl && study.liveLabel && (
              <a href={study.liveUrl}>{study.liveLabel}</a>
            )}
            <Link href="/work">All work</Link>
          </p>
        </section>
      </div>
    </SubpageShell>
  );
}
