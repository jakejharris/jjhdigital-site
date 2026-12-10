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
  rule: 'rgba(240, 236, 223, 0.14)',
  subtle: 'rgba(240, 236, 223, 0.54)',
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
  align?: 'center' | 'left';
  children: ReactNode;
};

export async function renderEditorialOgCard({
  align = 'center',
  children,
}: EditorialOgCardProps): Promise<ImageResponse> {
  const fonts = await loadOgFonts();
  const p = carbonOgPalette;

  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: align === 'center' ? 'center' : 'flex-start',
          width: '100%',
          height: '100%',
          paddingTop: 96,
          paddingBottom: 96,
          paddingLeft: 120,
          paddingRight: 120,
          backgroundColor: p.background,
          color: p.ink,
          fontFamily: 'Inter',
        }}
      >
        {children}
      </div>
    ),
    {
      ...OG_IMAGE_SIZE,
      fonts,
    },
  );
}
