import { carbonOgPalette, renderEditorialOgCard } from '@/lib/og-card';
import { site } from '@/lib/site';

export const alt = site.title;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpenGraphImage() {
  const p = carbonOgPalette;

  return renderEditorialOgCard({
    kicker: 'AI STUDIO',
    footerLeft: 'jjhdigital.com',
    footerRight: site.twitterHandle,
    children: (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            display: 'flex',
            fontFamily: 'Cormorant',
            fontWeight: 600,
            fontSize: 148,
            letterSpacing: '-0.04em',
            lineHeight: 0.92,
            color: p.ink,
          }}
        >
          {site.name}
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 36,
            maxWidth: 780,
            fontFamily: 'Inter',
            fontWeight: 400,
            fontSize: 30,
            lineHeight: 1.42,
            color: p.body,
          }}
        >
          We design and build AI systems and the products around them.
        </div>
      </div>
    ),
  });
}
