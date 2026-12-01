import type { MetadataRoute } from 'next';
import { absoluteUrl, site } from '@/lib/site';
import { caseStudies } from '@/lib/work';

const siteLastModified = '2026-12-01';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: site.url,
      lastModified: siteLastModified,
      changeFrequency: 'monthly',
      priority: 1,
    },
    {
      url: absoluteUrl('/services'),
      lastModified: siteLastModified,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: absoluteUrl('/work'),
      lastModified: siteLastModified,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    ...caseStudies.map((study) => ({
      url: absoluteUrl(`/work/${study.slug}`),
      lastModified: study.lastModified,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
    {
      url: absoluteUrl('/about'),
      lastModified: siteLastModified,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
  ];
}
