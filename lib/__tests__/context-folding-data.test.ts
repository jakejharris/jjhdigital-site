import { describe, expect, it } from 'vitest';
import {
  CONCEPT_GUIDE_TOPICS,
  METHOD_GUIDES,
  MODEL_LINKS,
  PAPER_PDF_URL,
  computeParetoFrontier,
  contextFoldingParetoData,
  getMethodGuide,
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

    const cf2Ds = contextFoldingParetoData.datasets.qwen2_5_3b_cf2_val;
    expect(cf2Ds).toBeDefined();
    expect(cf2Ds.status).toBe('val_preliminary');
    expect(cf2Ds.splitDigest).toBe('fadcb987956e89a1');
    expect(cf2Ds.points).toHaveLength(5);

    const cf2Cal = cf2Ds.points.find((p) => p.id === 'cf2_c2c_calibrated');
    expect(cf2Cal).toMatchObject({
      name: 'CF2 C2-C Calibrated (Ours)',
      comp: 7.2,
      retr: 77.1,
      agg: 72.6,
      memMib: 20.06,
      macro: 71.3,
      ppl: 8.36,
      qaExactContainment: 58.3,
      hero: true,
    });
  });

  it('computes the exact 3D non-dominated Pareto frontier across all seven datasets in largest-first order', () => {
    const expectedFrontiers: Record<string, string[]> = {
      qwen2_5_7b: ['full_kv', 'hybrid_novel'],
      qwen2_5_7b_8k: ['full_kv', 'streaming_rerotated', 'hybrid_novel'],
      qwen2_5_7b_16k: ['full_kv', 'streaming_rerotated', 'hybrid_novel'],
      qwen2_5_3b: ['full_kv', 'hybrid_novel'],
      qwen2_5_3b_cf2_val: ['full_kv', 'cf2_c2b_unified', 'cf2_c2c_calibrated'],
      smollm2_1_7b: ['full_kv', 'hybrid_novel'],
      smollm2_1_7b_8k: ['full_kv', 'h2o_age_norm', 'hybrid_novel'],
    };
    expect(Object.keys(contextFoldingParetoData.datasets)).toEqual(Object.keys(expectedFrontiers));
    for (const [key, ds] of Object.entries(contextFoldingParetoData.datasets)) {
      const frontier = computeParetoFrontier(ds.points);
      expect(frontier.map((p) => p.id), `Frontier mismatch for ${key}`).toEqual(
        expectedFrontiers[key],
      );
    }
  });

  it('formats percent of Full KV RAM cleanly', () => {
    expect(percentOfFullKv(99.1, 773.0)).toBe('12.8%');
    expect(percentOfFullKv(773.0, 773.0)).toBe('100.0%');
  });

  it('provides a non-empty plain-English explainer and valid https:// references for every method', () => {
    expect(PAPER_PDF_URL === null || PAPER_PDF_URL.startsWith('https://')).toBe(true);

    for (const [datasetKey, ds] of Object.entries(contextFoldingParetoData.datasets)) {
      for (const point of ds.points) {
        const guide = getMethodGuide(point.id, datasetKey);
        expect(guide, `Missing guide for ${point.id}`).not.toBeNull();
        expect(guide!.explainer.trim().length).toBeGreaterThan(40);
        expect(guide!.explainer).not.toContain('—');

        for (const ref of guide!.references) {
          expect(ref.label.trim().length).toBeGreaterThan(0);
          expect(ref.href.startsWith('https://')).toBe(true);
          expect(['paper', 'model']).toContain(ref.kind);
          expect(() => new URL(ref.href)).not.toThrow();
        }
      }
    }

    // Dataset-specific model links for Full KV
    expect(getMethodGuide('full_kv', 'smollm2_1_7b')?.references).toEqual([
      {
        label: MODEL_LINKS.smollm2_1_7b.label,
        href: 'https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B',
        kind: 'model',
      },
    ]);
    expect(getMethodGuide('full_kv', 'qwen2_5_3b')?.references).toEqual([
      {
        label: MODEL_LINKS.qwen2_5_3b.label,
        href: 'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct',
        kind: 'model',
      },
    ]);
    expect(getMethodGuide('full_kv', 'qwen2_5_7b')?.references).toEqual([
      {
        label: MODEL_LINKS.qwen2_5_7b.label,
        href: 'https://huggingface.co/Qwen/Qwen2.5-7B-Instruct',
        kind: 'model',
      },
    ]);
    expect(getMethodGuide('full_kv', 'qwen2_5_7b_8k')?.references).toEqual([
      {
        label: MODEL_LINKS.qwen2_5_7b.label,
        href: 'https://huggingface.co/Qwen/Qwen2.5-7B-Instruct',
        kind: 'model',
      },
    ]);
    expect(getMethodGuide('full_kv', 'qwen2_5_7b_16k')?.references).toEqual([
      {
        label: MODEL_LINKS.qwen2_5_7b.label,
        href: 'https://huggingface.co/Qwen/Qwen2.5-7B-Instruct',
        kind: 'model',
      },
    ]);
    expect(getMethodGuide('full_kv', 'smollm2_1_7b_8k')?.references).toEqual([
      {
        label: MODEL_LINKS.smollm2_1_7b.label,
        href: 'https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B',
        kind: 'model',
      },
    ]);

    expect(getMethodGuide('full_kv', 'qwen2_5_3b_cf2_val')?.references).toEqual([
      {
        label: MODEL_LINKS.qwen2_5_3b.label,
        href: 'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct',
        kind: 'model',
      },
    ]);
    // Verified arXiv links on baseline papers
    expect(METHOD_GUIDES.quest_query_aware.references[0].href).toBe('https://arxiv.org/abs/2406.10774');
    expect(METHOD_GUIDES.h2o_age_norm.references[0].href).toBe('https://arxiv.org/abs/2306.14048');
    expect(METHOD_GUIDES.snapkv_maxpool5.references[0].href).toBe('https://arxiv.org/abs/2404.14469');
    expect(METHOD_GUIDES.streaming_rerotated.references[0].href).toBe('https://arxiv.org/abs/2309.17453');
    expect(METHOD_GUIDES.hybrid_delta.references[0].href).toBe('https://arxiv.org/abs/2406.06484');
    expect(METHOD_GUIDES.kvmerger_cosine.references[0].href).toBe('https://arxiv.org/abs/2407.08454');
  });

  it('ships four plain-English Concept Guide topics with zero em dashes', () => {
    expect(CONCEPT_GUIDE_TOPICS).toHaveLength(4);
    for (const topic of CONCEPT_GUIDE_TOPICS) {
      expect(topic.title.trim().length).toBeGreaterThan(0);
      expect(topic.summary.trim().length).toBeGreaterThan(60);
      expect(topic.summary).not.toContain('—');
      expect(topic.facts.length).toBeGreaterThanOrEqual(2);
      for (const fact of topic.facts) {
        expect(fact).not.toContain('—');
      }
    }
  });
});
