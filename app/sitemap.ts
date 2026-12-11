import type { MetadataRoute } from 'next';
import { site } from '@/lib/site';

const LAST_MODIFIED = new Date('2026-12-10T00:00:00.000Z');

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: site.url, lastModified: LAST_MODIFIED, changeFrequency: 'monthly', priority: 1 },
    { url: `${site.url}/models`, lastModified: LAST_MODIFIED, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${site.url}/papers`, lastModified: LAST_MODIFIED, changeFrequency: 'monthly', priority: 0.8 },
    {
      url: `${site.url}/papers/context-folding`,
      lastModified: LAST_MODIFIED,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
  ];
}
