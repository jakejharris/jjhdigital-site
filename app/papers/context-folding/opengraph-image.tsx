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
  const qwen7bSpans = qwen7b.points.find((pt) => pt.id === 'sparse_only')!;
  const aggDelta = (qwen7bOurs.agg - qwen7bSpans.agg).toFixed(1);

  // O(1) methods on Qwen2.5-7B 4K sorted by distributed aggregation (fwe_agg) for the stepped voxel motif.
  const o1Bars = qwen7b.points
    .filter((pt) => pt.group !== 'oracle' && pt.group !== 'ol')
    .sort((a, b) => a.agg - b.agg);

  const maxAgg = Math.max(...o1Bars.map((pt) => pt.agg));

  return {
    compressionRange: `${minComp}x to ${maxComp}x`,
    qwen7bAgg: `${qwen7bOurs.agg.toFixed(1)}%`,
    aggDeltaLabel: `+${aggDelta}pp vs spans`,
    voxelBars: o1Bars.map((pt) => ({
      id: pt.id,
      hero: pt.hero,
      blocks: Math.max(1, Math.round((pt.agg / maxAgg) * 10)),
    })),
  };
}

export default async function ContextFoldingOpenGraphImage() {
  const p = carbonOgPalette;
  const metrics = getContextFoldingCardMetrics();

  const kpis = [
    {
      label: 'KV COMPRESSION',
      value: metrics.compressionRange,
      detail: 'Across 4K to 16K',
      accent: false,
    },
    {
      label: '7B AGGREGATION (4K)',
      value: metrics.qwen7bAgg,
      detail: metrics.aggDeltaLabel,
      accent: true,
    },
    {
      label: 'LIVE KV',
      value: 'O(1)',
      detail: 'Flat to 1M tokens',
      accent: false,
    },
  ];

  return renderEditorialOgCard({
    kicker: 'JJH DIGITAL · RESEARCH PAPER',
    footerLeft: 'Qwen2.5-7B · Qwen2.5-3B · SmolLM2-1.7B',
    footerRight: 'jjhdigital.com/papers/context-folding',
    children: (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        {/* Hero row: title/subtitle left, stepped architectural voxel bar motif right */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 32,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              maxWidth: 800,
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
              Context Folding
            </div>
            <div
              style={{
                display: 'flex',
                marginTop: 22,
                fontFamily: 'Inter',
                fontWeight: 400,
                fontSize: 22,
                lineHeight: 1.4,
                color: p.body,
              }}
            >
              Breaking the 3-Way KV Compression Tradeoff · Zero Retraining
            </div>
          </div>

          {/* Stepped architectural voxel bar motif encoding 7B 4K O(1) aggregation */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              flexShrink: 0,
              paddingBottom: 4,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                gap: 10,
                paddingBottom: 10,
                borderBottom: `1px solid ${p.rule}`,
              }}
            >
              {metrics.voxelBars.map((bar) => (
                <div
                  key={bar.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                  }}
                >
                  {Array.from({ length: bar.blocks }, (_, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        width: 22,
                        height: 8,
                        backgroundColor: bar.hero ? p.accent : p.mutedBar,
                      }}
                    />
                  ))}
                </div>
              ))}
            </div>
            <div
              style={{
                display: 'flex',
                marginTop: 8,
                fontFamily: 'Inter',
                fontWeight: 600,
                fontSize: 12,
                letterSpacing: '0.14em',
                color: p.body,
              }}
            >
              7B 4K O(1) AGG
            </div>
          </div>
        </div>

        {/* Verified KPI row */}
        <div
          style={{
            display: 'flex',
            gap: 36,
            marginTop: 40,
            paddingTop: 28,
            borderTop: `1px solid ${p.rule}`,
          }}
        >
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              style={{
                display: 'flex',
                flexDirection: 'column',
                flex: 1,
                gap: 6,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  fontFamily: 'Inter',
                  fontWeight: 600,
                  fontSize: 13,
                  letterSpacing: '0.16em',
                  color: p.body,
                }}
              >
                {kpi.label}
              </div>
              <div
                style={{
                  display: 'flex',
                  fontFamily: 'Inter',
                  fontWeight: 600,
                  fontSize: 40,
                  letterSpacing: '-0.02em',
                  lineHeight: 1.1,
                  color: kpi.accent ? p.accent : p.ink,
                }}
              >
                {kpi.value}
              </div>
              <div
                style={{
                  display: 'flex',
                  fontFamily: 'Inter',
                  fontWeight: 400,
                  fontSize: 18,
                  color: p.body,
                }}
              >
                {kpi.detail}
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
  });
}
