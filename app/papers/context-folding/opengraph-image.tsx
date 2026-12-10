import { carbonOgPalette, renderEditorialOgCard } from '@/lib/og-card';
import { contextFoldingParetoData } from '@/lib/papers/context-folding-data';
import { site } from '@/lib/site';

export const alt = `Context Folding: Breaking the 3-Way KV Compression Tradeoff | ${site.name}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

function getContextFoldingCardMetrics() {
  const allDatasets = Object.values(contextFoldingParetoData.datasets);
  const oursComps = allDatasets
    .map((ds) => ds.points.find((pt) => pt.id === 'hybrid_novel')?.comp)
    .filter((v): v is number => typeof v === 'number');

  const minComp = Math.min(...oursComps).toFixed(1);
  const maxComp = Math.max(...oursComps).toFixed(1);

  const qwen7b = contextFoldingParetoData.datasets.qwen2_5_7b;
  const qwen7bOurs = qwen7b.points.find((pt) => pt.id === 'hybrid_novel')!;

  return {
    compressionRange: `${minComp}x to ${maxComp}x`,
    qwen7bAgg: `${qwen7bOurs.agg.toFixed(1)}%`,
  };
}

export default async function ContextFoldingOpenGraphImage() {
  const p = carbonOgPalette;
  const metrics = getContextFoldingCardMetrics();

  const stats = [
    {
      value: metrics.compressionRange,
      label: 'KV compression, 4K to 16K',
      accent: false,
    },
    {
      value: metrics.qwen7bAgg,
      label: '7B aggregation at 4K',
      accent: true,
    },
    {
      value: 'O(1)',
      label: 'Live KV to 1M tokens',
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
            fontFamily: 'Inter',
            fontWeight: 600,
            fontSize: 13,
            letterSpacing: '0.24em',
            color: p.accent,
            marginBottom: 20,
          }}
        >
          {`${site.name} · PAPER`}
        </div>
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
          Context Folding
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
          Breaking the 3-way KV compression tradeoff.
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
