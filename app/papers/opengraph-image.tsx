import { carbonOgPalette, renderEditorialOgCard } from '@/lib/og-card';
import { site } from '@/lib/site';

export const alt = `Research Papers | ${site.name}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function PapersOpenGraphImage() {
  const p = carbonOgPalette;

  return renderEditorialOgCard({
    kicker: 'JJH DIGITAL · PAPERS',
    footerLeft: 'jjhdigital.com/papers',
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
            fontSize: 116,
            letterSpacing: '-0.03em',
            lineHeight: 0.96,
            color: p.ink,
          }}
        >
          Research Papers
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 32,
            maxWidth: 780,
            fontFamily: 'Inter',
            fontWeight: 400,
            fontSize: 28,
            lineHeight: 1.48,
            color: p.body,
          }}
        >
          Sealed blind-test evaluations and systems notes, featuring Context Folding O(1) KV cache compression.
        </div>
      </div>
    ),
  });
}
