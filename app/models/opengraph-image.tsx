import { carbonOgPalette, renderEditorialOgCard } from '@/lib/og-card';
import { site } from '@/lib/site';

export const alt = `Models | ${site.name}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function ModelsOpenGraphImage() {
  const p = carbonOgPalette;

  return renderEditorialOgCard({
    kicker: 'JJH DIGITAL · MODELS',
    footerLeft: 'jjhdigital.com/models',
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
            fontSize: 124,
            letterSpacing: '-0.03em',
            lineHeight: 0.94,
            color: p.ink,
          }}
        >
          Models
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 32,
            maxWidth: 640,
            fontFamily: 'Inter',
            fontWeight: 400,
            fontSize: 28,
            lineHeight: 1.48,
            color: p.body,
          }}
        >
          Releases, open-weights evaluations, and custom inference systems.
        </div>
      </div>
    ),
  });
}
