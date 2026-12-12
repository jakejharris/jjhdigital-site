import { carbonOgPalette, renderEditorialOgCard } from '@/lib/og-card';
import { PAPER_SHORT_TITLE, PAPER_SUBTITLE, PAPER_TITLE } from '@/lib/papers/context-folding-v09';
import { site } from '@/lib/site';

export const alt = `${PAPER_TITLE} | ${site.name}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function ContextFoldingOpenGraphImage() {
  const p = carbonOgPalette;

  const stats = [
    {
      value: '8x',
      label: 'Qwen2.5-3B 16K retained-state vs BF16',
      accent: false,
    },
    {
      value: '64',
      label: 'Items per task (confirmatory)',
      accent: true,
    },
    {
      value: '0',
      label: 'Retrained parameters',
      accent: false,
    },
  ];

  return renderEditorialOgCard({
    align: 'center',
    children: (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          width: 720,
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
            marginTop: 20,
            fontFamily: 'Inter',
            fontWeight: 400,
            fontSize: 22,
            lineHeight: 1.45,
            color: p.body,
          }}
        >
          {`${PAPER_SUBTITLE}.`}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            width: '100%',
            gap: 48,
            marginTop: 48,
            paddingTop: 28,
            borderTop: `1px solid ${p.rule}`,
          }}
        >
          {stats.map((stat) => (
            <div
              key={stat.label}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  fontFamily: 'Inter',
                  fontWeight: 600,
                  fontSize: 34,
                  letterSpacing: '-0.02em',
                  lineHeight: 1.1,
                  color: stat.accent ? p.accent : p.ink,
                }}
              >
                {stat.value}
              </div>
              <div
                style={{
                  display: 'flex',
                  fontFamily: 'Inter',
                  fontWeight: 400,
                  fontSize: 15,
                  color: p.subtle,
                }}
              >
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
  });
}
