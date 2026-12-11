import type { MetadataRoute } from 'next';
import { site } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: site.url, changeFrequency: 'monthly', priority: 1 },
    { url: `${site.url}/models`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${site.url}/papers`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${site.url}/papers/context-folding`, changeFrequency: 'monthly', priority: 0.9 },
  ];
}
