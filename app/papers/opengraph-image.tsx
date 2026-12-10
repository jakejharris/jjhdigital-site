import { carbonOgPalette, renderEditorialOgCard } from '@/lib/og-card';
import { site } from '@/lib/site';

export const alt = `Research Papers | ${site.name}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function PapersOpenGraphImage() {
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
            fontFamily: 'Inter',
            fontWeight: 600,
            fontSize: 13,
            letterSpacing: '0.24em',
            color: p.accent,
            marginBottom: 22,
          }}
        >
          {site.name}
        </div>
        <div
          style={{
            display: 'flex',
            fontFamily: 'Cormorant',
            fontWeight: 600,
            fontSize: 112,
            letterSpacing: '-0.03em',
            lineHeight: 0.96,
            color: p.ink,
          }}
        >
          Papers
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 26,
            maxWidth: 680,
            justifyContent: 'center',
            textAlign: 'center',
            fontFamily: 'Inter',
            fontWeight: 400,
            fontSize: 21,
            lineHeight: 1.5,
            color: p.body,
          }}
        >
          Sealed blind-test evaluations and systems notes.
        </div>
      </div>
    ),
  });
}
