import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { displayFont } from '../../fonts';
import ButtonLab from '@/components/ButtonLab';
import { site } from '@/lib/site';

// Temporary preview-only route for comparing button micro-animation directions
// on Vercel Preview. Not linked from sitemap.ts, marked noindex, and 404s on
// production Vercel deployments; remove before merging to main.
export const metadata: Metadata = {
  title: `Button Craft Preview | ${site.name}`,
  description: 'Temporary preview comparing Models and Papers button craft directions.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function ButtonLabPage() {
  if (process.env.VERCEL_ENV === 'production') notFound();
  return (
    <main className="letterhead">
      <section className="letterhead-content">
        <ButtonLab displayClassName={displayFont.className} />
      </section>
    </main>
  );
}
