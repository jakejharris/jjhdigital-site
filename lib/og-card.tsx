import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ReactNode } from 'react';
import { homepagePalettes } from '@/lib/homepage-design/choices';

export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;
export const OG_IMAGE_CONTENT_TYPE = 'image/png' as const;

// Carbon keeps every social share card crisp and legible on dark & light feeds.
export const carbonOgPalette = {
  ...homepagePalettes[4],
  rule: 'rgba(240, 236, 223, 0.16)',
  tick: 'rgba(240, 236, 223, 0.34)',
  subtleSurface: 'rgba(240, 236, 223, 0.045)',
  mutedBar: 'rgba(240, 236, 223, 0.24)',
} as const;

type LoadedOgFonts = NonNullable<ConstructorParameters<typeof ImageResponse>[1]>['fonts'];

let cachedFontsPromise: Promise<LoadedOgFonts> | null = null;

export function loadOgFonts(): Promise<LoadedOgFonts> {
  if (!cachedFontsPromise) {
    const fontsDir = join(process.cwd(), 'app/fonts');
    cachedFontsPromise = Promise.all([
      readFile(join(fontsDir, 'cormorant-garamond.ttf')),
      readFile(join(fontsDir, 'cormorant-garamond-semibold.ttf')),
      readFile(join(fontsDir, 'inter-regular.ttf')),
      readFile(join(fontsDir, 'inter-semibold.ttf')),
    ]).then(([cormorantRegular, cormorantSemibold, interRegular, interSemibold]) => [
      { name: 'Cormorant', data: cormorantRegular, weight: 400 as const, style: 'normal' as const },
      { name: 'Cormorant', data: cormorantSemibold, weight: 600 as const, style: 'normal' as const },
      { name: 'Inter', data: interRegular, weight: 400 as const, style: 'normal' as const },
      { name: 'Inter', data: interSemibold, weight: 600 as const, style: 'normal' as const },
    ]);
  }
  return cachedFontsPromise;
}

type EditorialOgCardProps = {
  kicker: string;
  footerLeft: string;
  footerRight: string;
  children: ReactNode;
};

export async function renderEditorialOgCard({
  kicker,
  footerLeft,
  footerRight,
  children,
}: EditorialOgCardProps): Promise<ImageResponse> {
  const fonts = await loadOgFonts();
  const p = carbonOgPalette;

  return new ImageResponse(
    (
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: '100%',
          height: '100%',
          paddingTop: 56,
          paddingBottom: 56,
          paddingLeft: 72,
          paddingRight: 72,
          backgroundColor: p.background,
          color: p.ink,
          fontFamily: 'Inter',
        }}
      >
        {/* Architectural drafting grid + four corner registration ticks */}
        <svg
          width="1200"
          height="630"
          viewBox="0 0 1200 630"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
          }}
        >
          {Array.from({ length: 18 }, (_, i) => {
            const x = 64 * (i + 1);
            return (
              <line
                key={`v-${x}`}
                x1={x}
                y1={0}
                x2={x}
                y2={630}
                stroke={p.grid}
                strokeWidth="1"
              />
            );
          })}
          {Array.from({ length: 9 }, (_, i) => {
            const y = 64 * (i + 1);
            return (
              <line
                key={`h-${y}`}
                x1={0}
                y1={y}
                x2={1200}
                y2={y}
                stroke={p.grid}
                strokeWidth="1"
              />
            );
          })}
          {/* Top-left registration tick */}
          <line x1={28} y1={28} x2={44} y2={28} stroke={p.tick} strokeWidth="1" />
          <line x1={28} y1={28} x2={28} y2={44} stroke={p.tick} strokeWidth="1" />
          {/* Top-right registration tick */}
          <line x1={1156} y1={28} x2={1172} y2={28} stroke={p.tick} strokeWidth="1" />
          <line x1={1172} y1={28} x2={1172} y2={44} stroke={p.tick} strokeWidth="1" />
          {/* Bottom-left registration tick */}
          <line x1={28} y1={602} x2={44} y2={602} stroke={p.tick} strokeWidth="1" />
          <line x1={28} y1={586} x2={28} y2={602} stroke={p.tick} strokeWidth="1" />
          {/* Bottom-right registration tick */}
          <line x1={1156} y1={602} x2={1172} y2={602} stroke={p.tick} strokeWidth="1" />
          <line x1={1172} y1={586} x2={1172} y2={602} stroke={p.tick} strokeWidth="1" />
        </svg>

        {/* Top architectural kicker */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div
            style={{
              width: 8,
              height: 8,
              backgroundColor: p.accent,
              display: 'flex',
            }}
          />
          <span
            style={{
              fontFamily: 'Inter',
              fontSize: 16,
              fontWeight: 600,
              letterSpacing: '0.18em',
              color: p.accent,
            }}
          >
            {kicker}
          </span>
        </div>

        {/* Main plate content */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            flexGrow: 1,
            paddingTop: 12,
            paddingBottom: 12,
          }}
        >
          {children}
        </div>

        {/* Letterhead hairline footer */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: `1px solid ${p.rule}`,
            paddingTop: 22,
            fontFamily: 'Inter',
            fontSize: 20,
            fontWeight: 400,
            color: p.body,
          }}
        >
          <span style={{ color: p.ink }}>{footerLeft}</span>
          <span style={{ color: p.body }}>{footerRight}</span>
        </div>
      </div>
    ),
    {
      ...OG_IMAGE_SIZE,
      fonts,
    },
  );
}
