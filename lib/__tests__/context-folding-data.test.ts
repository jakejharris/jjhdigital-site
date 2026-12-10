import { describe, expect, it } from 'vitest';
import {
  computeParetoFrontier,
  contextFoldingParetoData,
  percentOfFullKv,
} from '../papers/context-folding-data';

describe('context folding sealed blind_test dataset', () => {
  it('preserves exact sealed SmolLM2-1.7B schema and all 10 methods', () => {
    const ds = contextFoldingParetoData.datasets.smollm2_1_7b;
    expect(ds).toBeDefined();
    expect(ds.status).toBe('sealed_complete');
    expect(ds.fullKvMib).toBe(773.0);
    expect(ds.splitDigest).toBe(
      'b22162c6d146c9d10f5ae9edc9561691d3124ceee0080b54c7156c9f7e7d8d88',
    );
    expect(ds.points).toHaveLength(10);

    const hero = ds.points.find((p) => p.id === 'hybrid_novel');
    expect(hero).toMatchObject({
      name: 'Context Folding (Ours)',
      comp: 7.8,
      retr: 41.7,
      agg: 38.5,
      memMib: 99.1,
      macro: 34.3,
      ppl: 13.77,
      hero: true,
    });
  });

  it('computes the exact 3D non-dominated Pareto frontier', () => {
    const ds = contextFoldingParetoData.datasets.smollm2_1_7b;
    const frontier = computeParetoFrontier(ds.points);
    expect(frontier.map((p) => p.id)).toEqual(['full_kv', 'hybrid_novel']);
  });

  it('formats percent of Full KV RAM cleanly', () => {
    expect(percentOfFullKv(99.1, 773.0)).toBe('12.8%');
    expect(percentOfFullKv(773.0, 773.0)).toBe('100.0%');
  });
});
