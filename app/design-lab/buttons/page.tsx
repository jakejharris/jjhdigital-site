import type { Metadata } from 'next';
import { displayFont } from '../../fonts';
import ButtonLab from '@/components/ButtonLab';
import { site } from '@/lib/site';

// Temporary preview-only route for comparing button micro-animation directions
// on Vercel Preview. Not linked from sitemap.ts and marked noindex so it stays
// out of search engines; remove before merging to main.
export const metadata: Metadata = {
  title: `Button Craft Preview | ${site.name}`,
  description: 'Temporary preview comparing Models and Papers button craft directions.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function ButtonLabPage() {
  return (
    <main className="letterhead">
      <section className="letterhead-content">
        <ButtonLab displayClassName={displayFont.className} />
      </section>
    </main>
  );
}
