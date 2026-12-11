import type { Metadata } from 'next';
import { bodyFont, displayFont } from '../fonts';
import ModelsMasthead from '@/components/ModelsMasthead';
import StudioButton from '@/components/StudioButton';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: `Models | ${site.name}`,
  description: `Models built and released by ${site.name}.`,
  alternates: {
    canonical: `${site.url}/models`,
  },
};

export default function ModelsPage() {
  return (
    <main className="letterhead">
      <section className="letterhead-content">
        <ModelsMasthead
          displayFontClassName={displayFont.className}
          bodyFontClassName={bodyFont.className}
        />
        <div className="letterhead-note">
          <p>Models from {site.name} are coming soon. This sheet will list our releases, evaluations, and weights.</p>
        </div>
        <nav className="stub-actions" aria-label="Navigation">
          <StudioButton href="/" label="Back to JJH DIGITAL" direction="back" iconOnly />
          <StudioButton href="/papers" label="Papers" />
        </nav>
      </section>
    </main>
  );
}
