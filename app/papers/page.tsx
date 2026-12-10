import type { Metadata } from 'next';
import { displayFont } from '../fonts';
import StudioButton from '@/components/StudioButton';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: `Papers | ${site.name}`,
  description: `Research papers and technical notes from ${site.name}.`,
  alternates: {
    canonical: `${site.url}/papers`,
  },
};

export default function PapersPage() {
  return (
    <main className="letterhead">
      <section className="letterhead-content">
        <h1 className={`not-found-title ${displayFont.className}`}>Papers</h1>
        <div className="letterhead-note">
          <p>Research papers and technical notes from {site.name} are coming soon.</p>
        </div>
        <nav className="stub-actions" aria-label="Navigation">
          <StudioButton href="/" label="Back to JJH DIGITAL" variant="decode" direction="back" />
          <StudioButton href="/models" label="Models" variant="decode" />
        </nav>
      </section>
    </main>
  );
}
