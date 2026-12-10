import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { displayFont } from '../../fonts';
import HomeLayoutLab from '@/components/HomeLayoutLab';
import { site } from '@/lib/site';

// Temporary preview-only route for comparing mobile action-row variations,
// Email copy/reveal treatments, die placements, and 3D craps-table bounce
// physics on Vercel Preview. Not linked from sitemap.ts, marked noindex, and
// 404s on production Vercel deployments; remove before merging to main.
export const metadata: Metadata = {
  title: `Home Layout & 3D Die Lab | ${site.name}`,
  description: 'Temporary preview comparing mobile action-row layouts, Email copy interactions, die placements, and 3D bounce physics.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function HomeLayoutLabPage() {
  if (process.env.VERCEL_ENV === 'production') notFound();
  return <HomeLayoutLab displayClassName={displayFont.className} />;
}
