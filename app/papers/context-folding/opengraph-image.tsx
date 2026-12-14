import { carbonOgPalette, renderEditorialOgCard } from '@/lib/og-card';
import { PAPER_SHORT_TITLE, PAPER_TITLE } from '@/lib/papers/context-folding-v09';
import { site } from '@/lib/site';

export const alt = `${PAPER_TITLE} | ${site.name}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const FULL_KV_TICKS = Array.from({ length: 40 }, (_, i) => i);
const FOLDED_KV_TICKS = Array.from({ length: 6 }, (_, i) => i);

export default async function ContextFoldingOpenGraphImage() {
  const p = carbonOgPalette;

  return renderEditorialOgCard({
    align: 'center',
    children: (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          width: 592,
        }}
      >
        <div
          style={{
            display: 'flex',
            fontFamily: 'Cormorant',
            fontWeight: 600,
            fontSize: 96,
            letterSpacing: '-0.03em',
            lineHeight: 0.96,
            color: p.ink,
          }}
        >
          {PAPER_SHORT_TITLE}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginTop: 42,
            width: '100%',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              width: '100%',
            }}
          >
            {FULL_KV_TICKS.map((idx) => (
              <div
                key={idx}
                style={{
                  width: 7,
                  height: 24,
                  backgroundColor: 'rgba(240, 236, 223, 0.22)',
                }}
              />
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              marginTop: 12,
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
              }}
            >
              {FOLDED_KV_TICKS.map((idx) => (
                <div
                  key={idx}
                  style={{
                    width: 7,
                    height: 24,
                    backgroundColor: p.accent,
                  }}
                />
              ))}
            </div>
            <div
              style={{
                display: 'flex',
                marginLeft: 24,
                fontFamily: 'Inter',
                fontWeight: 400,
                fontSize: 20,
                letterSpacing: '-0.01em',
                color: 'rgba(240, 236, 223, 0.68)',
              }}
            >
              15% of Full KV
            </div>
          </div>
        </div>
      </div>
    ),
  });
}
