import rawData from './context-folding-pareto.json';

export type ParetoAxis = {
  label: string;
  unit: string;
  min: number;
  max: number;
  higherIsBetter: boolean;
};

export type ParetoGroup = 'ours' | 'oracle' | 'ol' | 'ablation' | 'baseline';

export type ParetoPoint = {
  id: string;
  name: string;
  group: ParetoGroup;
  color: string;
  comp: number;
  retr: number;
  agg: number;
  memMib: number;
  macro: number;
  ppl: number;
  hero: boolean;
  note: string;
};

export type DominatedBox = {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  zMin: number;
  zMax: number;
};

export type ParetoDataset = {
  label: string;
  status: string;
  splitDigest: string;
  fullKvMib: number;
  dominatedBox?: DominatedBox;
  points: ParetoPoint[];
};

export type ParetoData = {
  title: string;
  subtitle: string;
  axes: {
    x: ParetoAxis;
    y: ParetoAxis;
    z: ParetoAxis;
  };
  datasets: Record<string, ParetoDataset>;
};

export const contextFoldingParetoData = rawData as ParetoData;

export const GROUP_LABELS: Record<ParetoGroup, string> = {
  ours: 'Ours · O(1)',
  oracle: 'Oracle · O(L)',
  ol: 'O(L) Storage',
  ablation: 'Ablation · O(1)',
  baseline: 'Baseline · O(1)',
};

export const SHORT_POINT_NAMES: Record<string, string> = {
  hybrid_novel: 'Context Folding',
  full_kv: 'Full KV (Oracle)',
  quest_query_aware: 'Quest (106% KV)',
  sparse_only: 'Atomic Spans (P1)',
  hybrid_delta: 'Hybrid Delta',
  h2o_age_norm: 'H2O (6.7x)',
  fixed_grid_ablation: 'Fixed Grid',
  token_topk_surprise: 'Token Top-K',
  streaming_rerotated: 'StreamingLLM',
  snapkv_maxpool5: 'SnapKV',
};

export function shortPointName(point: Pick<ParetoPoint, 'id' | 'name'>): string {
  return SHORT_POINT_NAMES[point.id] ?? point.name;
}

export function groupLabel(group: string): string {
  return (GROUP_LABELS as Record<string, string>)[group] ?? group;
}

// 3D non-dominated Pareto set where higher (comp, retr, agg) is strictly better.
export function computeParetoFrontier(points: readonly ParetoPoint[]): ParetoPoint[] {
  return points
    .filter(
      (p) =>
        !points.some(
          (q) =>
            q.id !== p.id &&
            q.comp >= p.comp &&
            q.retr >= p.retr &&
            q.agg >= p.agg &&
            (q.comp > p.comp || q.retr > p.retr || q.agg > p.agg),
        ),
    )
    .sort((a, b) => a.comp - b.comp);
}

export function percentOfFullKv(memMib: number, fullKvMib: number): string {
  if (!fullKvMib) return '';
  return `${((memMib / fullKvMib) * 100).toFixed(1)}%`;
}
