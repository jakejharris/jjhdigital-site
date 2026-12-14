import { carbonOgPalette, renderEditorialOgCard } from '@/lib/og-card';
import { site } from '@/lib/site';

export const alt = site.title;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpenGraphImage() {
  const p = carbonOgPalette;

  return renderEditorialOgCard({
    align: 'center',
    children: (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            fontFamily: 'Cormorant',
            fontWeight: 600,
            fontSize: 120,
            letterSpacing: '-0.03em',
            lineHeight: 0.96,
            color: p.ink,
          }}
        >
          {site.name}
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 26,
            maxWidth: 720,
            justifyContent: 'center',
            textAlign: 'center',
            fontFamily: 'Inter',
            fontWeight: 400,
            fontSize: 21,
            lineHeight: 1.5,
            color: p.body,
          }}
        >
          We design and build AI systems and the products around them.
        </div>
      </div>
    ),
  });
}
