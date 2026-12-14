import { describe, expect, it } from 'vitest';
import {
  CONCEPT_GUIDE_TOPICS,
  FRONTIER_EXPLAINER,
  FRONTIER_TITLE,
  METHOD_GUIDES,
  MODEL_LINKS,
  PAPER_PDF_URL,
  computeParetoFrontier,
  contextFoldingParetoData,
  describeFrontier,
  formatSignedDelta,
  getMethodGuide,
  percentOfFullKv,
  shortPointName,
} from '../papers/context-folding-data';
import {
  ARXIV_URL,
  CODE_REPO_URL,
  CONFIRMATORY_N64_TABLES,
  CONFIRMATORY_PLAIN_INTRO,
  CONFIRMATORY_PROTOCOL_SUMMARY,
  CONFIRMATORY_STATISTICS,
  CORE_VS_RULER_TRADEOFF,
  PAPER_AUTHOR,
  PAPER_DEFINITION,
  PAPER_LICENSES,
  PAPER_SUBTITLE,
  PAPER_TITLE,
  PRODUCTION_CASE_STUDY,
  RELEASE_ARTIFACT_SLOTS,
  RELEASE_LINKS,
  ZENODO_DOI_URL,
  formatConfirmatoryScore,
} from '../papers/context-folding-v09';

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
      name: 'CFv1',
      comp: 7.8,
      retr: 41.7,
      agg: 38.5,
      memMib: 99.1,
      macro: 34.3,
      ppl: 13.77,
      hero: true,
    });

    const ds3b = contextFoldingParetoData.datasets.qwen2_5_3b;
    expect(ds3b).toBeDefined();
    expect(ds3b.status).toBe('sealed_complete');
    expect(ds3b.splitDigest).toBe('60918a87c5c51aa3');
    expect(ds3b.points).toHaveLength(16);
    expect(ds3b.points.find((p) => p.id === 'h2o_q4')).toMatchObject({
      name: 'H2O-Q4 (reimpl.)',
      comp: 6.69,
      retr: 43.8,
      agg: 59.6,
      macro: 44.1,
      ppl: 11.68,
    });
    expect(ds3b.points.find((p) => p.id === 'kivi_2bit')).toMatchObject({
      name: 'KIVI-2bit (reimpl.)',
      comp: 6.97,
      macro: 22.9,
      ppl: 19.28,
    });
    expect(ds3b.points.find((p) => p.id === 'd2o_merge')).toMatchObject({
      name: 'D2O (reimpl.)',
      comp: 6.69,
      macro: 21.9,
      ppl: 15.45,
    });
    expect(ds3b.points.find((p) => p.id === 'kvmerger_cosine')?.name).toBe('KVMerger (reimpl.)');

    const cf2Cal = ds3b.points.find((p) => p.id === 'cf2_c2c_calibrated');
    expect(cf2Cal).toMatchObject({
      name: 'CFv2 Calibrated',
      comp: 7.19,
      retr: 89.6,
      agg: 82.8,
      memMib: 20.09,
      macro: 78,
      ppl: 11.81,
      qaExactContainment: 50,
      hero: true,
    });

    const ds3b16k = contextFoldingParetoData.datasets.qwen2_5_3b_16k;
    expect(ds3b16k).toBeDefined();
    expect(ds3b16k.status).toBe('sealed_complete');
    expect(ds3b16k.splitDigest).toBe('2c2d90fb9e33b087');
    expect(ds3b16k.points).toHaveLength(12);
    expect(ds3b16k.points.find((p) => p.id === 'h2o_q4')).toMatchObject({
      name: 'H2O-Q4 (reimpl.)',
      comp: 8.01,
      macro: 40.4,
      ppl: 12.44,
    });
    expect(ds3b16k.points.find((p) => p.id === 'd2o_merge')).toMatchObject({
      name: 'D2O (reimpl.)',
      comp: 8.01,
      macro: 21.2,
      ppl: 16.38,
    });
    expect(ds3b16k.points.find((p) => p.id === 'kivi_2bit')).toMatchObject({
      name: 'KIVI-2bit (reimpl.)',
      comp: 8.03,
      macro: 19.9,
      ppl: 25.04,
    });
    expect(ds3b16k.points.find((p) => p.id === 'kvmerger_cosine')?.name).toBe('KVMerger (reimpl.)');
    expect(ds3b.points.find((p) => p.id === 'hybrid_novel')?.macro).toBe(38.5);
    expect(ds3b.points.find((p) => p.id === 'snapkv_maxpool5')?.macro).toBe(9.4);
    expect(ds3b16k.points.find((p) => p.id === 'cf2_c2b_unified')).toMatchObject({
      comp: 8.19,
      retr: 79.2,
      agg: 76.1,
      macro: 64.9,
      ppl: 12.71,
      hero: true,
    });
    expect(ds3b16k.points.find((p) => p.id === 'hybrid_novel')).toMatchObject({
      macro: 27.7,
      ppl: 15.3,
    });
  });

  it('computes the exact 3D non-dominated Pareto frontier across all three confirmatory and seven archived datasets', () => {
    const expectedFrontiers: Record<string, string[]> = {
      qwen2_5_3b_16k_confirm: ['full_kv', 'cf_phase', 'cf_witness'],
      qwen2_5_3b_4k_confirm: ['full_kv', 'h2o_q4_replay', 'cf_count_realloc'],
      smollm2_1_7b_4k_confirm: ['full_kv', 'h2o_q4_replay', 'cf_count_realloc'],
      qwen2_5_3b: ['full_kv', 'cf2_c2c_calibrated', 'hybrid_novel'],
      qwen2_5_3b_16k: ['full_kv', 'cf2_c2b_unified', 'sparse_only'],
      qwen2_5_7b: ['full_kv', 'hybrid_novel'],
      qwen2_5_7b_8k: ['full_kv', 'streaming_rerotated', 'hybrid_novel'],
      qwen2_5_7b_16k: ['full_kv', 'streaming_rerotated', 'hybrid_novel'],
      smollm2_1_7b: ['full_kv', 'hybrid_novel'],
      smollm2_1_7b_8k: ['full_kv', 'h2o_age_norm', 'hybrid_novel'],
    };
    expect(Object.keys(contextFoldingParetoData.datasets)).toEqual(Object.keys(expectedFrontiers));
    for (const [key, ds] of Object.entries(contextFoldingParetoData.datasets)) {
      const expectedStatus = key.endsWith('_confirm') ? 'confirmatory_locked' : 'sealed_complete';
      expect(ds.status).toBe(expectedStatus);
      const frontier = computeParetoFrontier(ds.points);
      expect(frontier.map((p) => p.id), `Frontier mismatch for ${key}`).toEqual(
        expectedFrontiers[key],
      );
    }
  });

  it('describes each frontier as compression-ordered segments with exact per-axis tradeoffs', () => {
    const summary = describeFrontier(contextFoldingParetoData.datasets.qwen2_5_3b.points);
    expect(summary.countLabel).toBe('3 non-dominated methods');
    expect(summary.methods.map(shortPointName)).toEqual([
      'Full KV (100% BF16)',
      'CFv2 Calibrated',
      'CFv1',
    ]);
    expect(summary.segments).toHaveLength(2);

    const [first, second] = summary.segments;
    expect(first.from.id).toBe('full_kv');
    expect(first.to.id).toBe('cf2_c2c_calibrated');
    expect(formatSignedDelta(first.dComp, 2, 'x')).toBe('+6.19x');
    expect(formatSignedDelta(first.dRetr, 1, ' pts')).toBe('-10.4 pts');
    expect(formatSignedDelta(first.dAgg, 1, ' pts')).toBe('+5.3 pts');
    expect(second.from.id).toBe('cf2_c2c_calibrated');
    expect(second.to.id).toBe('hybrid_novel');
    expect(formatSignedDelta(second.dComp, 2, 'x')).toBe('+0.19x');

    for (const [key, ds] of Object.entries(contextFoldingParetoData.datasets)) {
      const { methods, segments, countLabel } = describeFrontier(ds.points);
      expect(segments, `Segments for ${key}`).toHaveLength(methods.length - 1);
      expect(countLabel).toBe(`${methods.length} non-dominated methods`);
      for (const segment of segments) {
        // The ridge runs toward equal or higher compression; every step trades off at least one axis.
        expect(segment.dComp).toBeGreaterThanOrEqual(0);
        expect(Math.min(segment.dRetr, segment.dAgg)).toBeLessThan(0);
      }
    }

    expect(describeFrontier([]).countLabel).toBe('0 non-dominated methods');
    expect(describeFrontier(contextFoldingParetoData.datasets.qwen2_5_3b.points.slice(0, 1)))
      .toMatchObject({ countLabel: '1 non-dominated method', segments: [] });
  });

  it('formats signed deltas with a plain sign and no dash glyphs', () => {
    expect(formatSignedDelta(0.004, 2, 'x')).toBe('0.00x');
    expect(formatSignedDelta(-0.04, 1, ' pts')).toBe('0.0 pts');
    expect(formatSignedDelta(-81.2, 1, ' pts')).toBe('-81.2 pts');
    expect(formatSignedDelta(7.02, 2, 'x')).toBe('+7.02x');
  });

  it('keeps frontier tooltip copy plain: no em dashes, no retired branding', () => {
    expect(FRONTIER_TITLE).toBe('3D Pareto Frontier');
    expect(FRONTIER_EXPLAINER).toBe(
      'No rival matches or exceeds all axes and improves at least one.',
    );
    const copy = [
      FRONTIER_TITLE,
      FRONTIER_EXPLAINER,
      ...Object.values(contextFoldingParetoData.datasets).flatMap((ds) =>
        describeFrontier(ds.points).methods.map(shortPointName),
      ),
    ];
    for (const text of copy) {
      expect(text).not.toMatch(/[\u2012-\u2015]/);
      expect(text).not.toMatch(/\(Ours\)|Context Folding 2\.0|Paper v0\d/i);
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
        expect(guide!.explainer).not.toMatch(/[\u2013\u2014]/);

        for (const ref of guide!.references) {
          expect(ref.label.trim().length).toBeGreaterThan(0);
          expect(ref.href.startsWith('https://')).toBe(true);
          expect(['paper', 'model']).toContain(ref.kind);
          expect(() => new URL(ref.href)).not.toThrow();
        }
      }
    }

    // Dataset-specific model links for Full KV (confirmatory + archived)
    expect(getMethodGuide('full_kv', 'qwen2_5_3b_16k_confirm')?.references).toEqual([
      {
        label: MODEL_LINKS.qwen2_5_3b.label,
        href: 'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct',
        kind: 'model',
      },
    ]);
    expect(getMethodGuide('full_kv', 'qwen2_5_3b_4k_confirm')?.references).toEqual([
      {
        label: MODEL_LINKS.qwen2_5_3b.label,
        href: 'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct',
        kind: 'model',
      },
    ]);
    expect(getMethodGuide('full_kv', 'smollm2_1_7b_4k_confirm')?.references).toEqual([
      {
        label: MODEL_LINKS.smollm2_1_7b.label,
        href: 'https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct',
        kind: 'model',
      },
    ]);
    expect(getMethodGuide('full_kv', 'smollm2_1_7b')?.references).toEqual([
      {
        label: MODEL_LINKS.smollm2_1_7b.label,
        href: 'https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct',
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
        href: 'https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct',
        kind: 'model',
      },
    ]);

    expect(getMethodGuide('full_kv', 'qwen2_5_3b_16k')?.references).toEqual([
      {
        label: MODEL_LINKS.qwen2_5_3b.label,
        href: 'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct',
        kind: 'model',
      },
    ]);
    // Verify terminology: quenched Fenton-Wilkinson, never Frank-Wolfe
    expect(METHOD_GUIDES.cf2_c2c_calibrated.explainer).toContain('Fenton-Wilkinson');
    expect(METHOD_GUIDES.cf2_c2c_calibrated.explainer).not.toContain('Frank-Wolfe');
    // Verified arXiv links on baseline papers
    expect(METHOD_GUIDES.quest_query_aware.references[0].href).toBe('https://arxiv.org/abs/2406.10774');
    expect(METHOD_GUIDES.h2o_age_norm.references[0].href).toBe('https://arxiv.org/abs/2306.14048');
    expect(METHOD_GUIDES.snapkv_maxpool5.references[0].href).toBe('https://arxiv.org/abs/2404.14469');
    expect(METHOD_GUIDES.streaming_rerotated.references[0].href).toBe('https://arxiv.org/abs/2309.17453');
    expect(METHOD_GUIDES.hybrid_delta.references[0].href).toBe('https://arxiv.org/abs/2406.06484');
    expect(METHOD_GUIDES.kvmerger_cosine.references[0].href).toBe('https://arxiv.org/abs/2407.08454');
    expect(METHOD_GUIDES.h2o_q4.references[0].href).toBe('https://arxiv.org/abs/2306.14048');
    expect(METHOD_GUIDES.kivi_2bit.references[0].href).toBe('https://arxiv.org/abs/2402.02750');
    expect(METHOD_GUIDES.d2o_merge.references[0].href).toBe('https://arxiv.org/abs/2406.13035');
  });

  it('ships four plain-English Concept Guide topics without em or en dashes', () => {
    expect(CONCEPT_GUIDE_TOPICS).toHaveLength(4);
    expect(CONCEPT_GUIDE_TOPICS.map((t) => t.id)).toEqual([
      'all-buffer-byte-ledger',
      'count-realloc-core-ruler',
      'transactional-replay',
      'confirmatory-production',
    ]);
    for (const topic of CONCEPT_GUIDE_TOPICS) {
      expect(topic.title.trim().length).toBeGreaterThan(0);
      expect(topic.summary.trim().length).toBeGreaterThan(60);
      expect(topic.summary).not.toMatch(/[\u2013\u2014]/);
      expect(topic.facts.length).toBeGreaterThanOrEqual(2);
      for (const fact of topic.facts) {
        expect(fact).not.toMatch(/[\u2013\u2014]/);
      }
    }
  });

  it('locks Context Folding v09 title, release link slots, confirmatory N=64 tables, and pure-CF ERNIE-5.5 case study', () => {
    expect(PAPER_TITLE).toBe('Context Folding Compresses KV Caches');
    expect(PAPER_SUBTITLE).toBe('Context Folding Compresses KV Caches');
    expect(contextFoldingParetoData.title).toBe(PAPER_TITLE);
    expect(PAPER_AUTHOR).toMatchObject({
      name: 'Jake Harris',
      affiliation: 'JJH Digital',
      orcidId: '0009-0004-4292-7223',
      orcidUrl: 'https://orcid.org/0009-0004-4292-7223',
    });

    expect(PAPER_PDF_URL).toBe(
      'https://zenodo.org/records/25174623/preview/context-folding.pdf',
    );
    expect(ZENODO_DOI_URL).toBe('https://doi.org/10.5281/zenodo.25174623');
    expect(CODE_REPO_URL).toBe('https://github.com/jakejharris/context-folding');
    expect(ARXIV_URL === null || ARXIV_URL.startsWith('https://')).toBe(true);
    expect(RELEASE_LINKS.PAPER_PDF_URL).toBe(PAPER_PDF_URL);
    expect(RELEASE_ARTIFACT_SLOTS.map((s) => s.key)).toEqual(['pdf', 'zenodo', 'arxiv', 'code']);
    expect(PAPER_LICENSES.code.label).toBe('PolyForm Noncommercial 1.0.0 + Commercial License');
    expect(PAPER_LICENSES.code.url).toBe('https://polyformproject.org/licenses/noncommercial/1.0.0');
    expect(PAPER_LICENSES.commercial.url).toBe('mailto:jake@jjhdigital.com');
    expect(PAPER_LICENSES.manuscript.label).toBe('CC BY 4.0');

    expect(CONFIRMATORY_N64_TABLES).toHaveLength(4);
    const byId = Object.fromEntries(CONFIRMATORY_N64_TABLES.map((t) => [t.id, t]));

    for (const table of CONFIRMATORY_N64_TABLES) {
      expect(table.provisional, `${table.id} should be locked`).toBe(false);
      expect(table.lockStatus).toBe('Locked · 18/18 shards · N=64/task');
      for (const row of table.rows) {
        expect(row.primaryMetric, `${table.id}.${row.id} should not be TBD`).not.toBeNull();
        if (table.showPplColumn) {
          expect(row.ppl, `${table.id}.${row.id} PPL should not be TBD`).not.toBeNull();
        }
      }
    }

    // Qwen2.5-3B 4K Core (15% cap, exact QA containment M4C)
    expect(byId.qwen2_5_3b_4k.showPplColumn).toBe(true);
    expect(byId.qwen2_5_3b_4k.rows.find((r) => r.id === 'full_kv')).toMatchObject({
      primaryMetric: 0.893,
      ppl: 7.26,
      oracle: true,
    });
    expect(byId.qwen2_5_3b_4k.rows.find((r) => r.id === 'cf_count_realloc')).toMatchObject({
      primaryMetric: 0.788,
      ppl: 7.37,
      hero: true,
    });
    expect(byId.qwen2_5_3b_4k.rows.find((r) => r.id === 'cf_witness_val')).toMatchObject({
      primaryMetric: 0.752,
      ppl: 7.38,
    });
    expect(byId.qwen2_5_3b_4k.rows.find((r) => r.id === 'h2o_q4_replay')).toMatchObject({
      primaryMetric: 0.736,
      ppl: 7.38,
    });

    // Qwen2.5-3B 16K Core (12.5% = 8x cap)
    expect(byId.qwen2_5_3b_16k_core.showPplColumn).toBe(true);
    expect(byId.qwen2_5_3b_16k_core.rows.find((r) => r.id === 'full_kv')).toMatchObject({
      primaryMetric: 0.843,
      ppl: 7.86,
      oracle: true,
    });
    expect(byId.qwen2_5_3b_16k_core.rows.find((r) => r.id === 'cf_phase')).toMatchObject({
      primaryMetric: 0.728,
      ppl: 7.99,
    });
    expect(byId.qwen2_5_3b_16k_core.rows.find((r) => r.id === 'cf_witness')).toMatchObject({
      primaryMetric: 0.704,
      ppl: 7.97,
    });
    expect(byId.qwen2_5_3b_16k_core.rows.find((r) => r.id === 'cf_count_fixed44')).toMatchObject({
      primaryMetric: 0.7,
      ppl: 7.99,
    });
    expect(byId.qwen2_5_3b_16k_core.rows.find((r) => r.id === 'cf_witness_val')).toMatchObject({
      primaryMetric: 0.691,
      ppl: 7.97,
    });
    expect(byId.qwen2_5_3b_16k_core.rows.find((r) => r.id === 'cf_count_realloc')).toMatchObject({
      primaryMetric: 0.687,
      ppl: 7.97,
      hero: true,
    });
    expect(byId.qwen2_5_3b_16k_core.rows.find((r) => r.id === 'h2o_q4_replay')).toMatchObject({
      primaryMetric: 0.626,
      ppl: 7.93,
    });
    expect(byId.qwen2_5_3b_16k_core.rows.find((r) => r.id === 'cf_count_realloc_nr')).toMatchObject({
      primaryMetric: 0.547,
      ppl: 7.97,
    });
    expect(byId.qwen2_5_3b_16k_core.rows.find((r) => r.id === 'h2o_q4_nr')).toMatchObject({
      primaryMetric: 0.368,
      ppl: 7.92,
    });

    // Qwen2.5-3B 16K RULER-6 (12.5% = 8x cap)
    expect(byId.qwen2_5_3b_16k_ruler6.rows.find((r) => r.id === 'full_kv')?.primaryMetric).toBe(0.639);
    expect(byId.qwen2_5_3b_16k_ruler6.rows.find((r) => r.id === 'cf_witness_val')).toMatchObject({
      primaryMetric: 0.531,
      hero: true,
    });
    expect(byId.qwen2_5_3b_16k_ruler6.rows.find((r) => r.id === 'cf_witness')?.primaryMetric).toBe(0.508);
    expect(byId.qwen2_5_3b_16k_ruler6.rows.find((r) => r.id === 'cf_count_realloc')?.primaryMetric).toBe(0.503);
    expect(byId.qwen2_5_3b_16k_ruler6.rows.find((r) => r.id === 'h2o_q4_replay')?.primaryMetric).toBe(0.49);
    expect(byId.qwen2_5_3b_16k_ruler6.rows.find((r) => r.id === 'keydiff')?.primaryMetric).toBe(0.37);

    // SmolLM2-1.7B 4K Core (15% cap, honest tie H3)
    expect(byId.smollm2_1_7b_4k.showPplColumn).toBe(true);
    expect(byId.smollm2_1_7b_4k.rows.some((r) => r.hero)).toBe(false);
    expect(byId.smollm2_1_7b_4k.rows.find((r) => r.id === 'full_kv')).toMatchObject({
      primaryMetric: 0.591,
      ppl: 7.65,
      oracle: true,
    });
    expect(byId.smollm2_1_7b_4k.rows.find((r) => r.id === 'cf_count_realloc')).toMatchObject({
      primaryMetric: 0.572,
      ppl: 7.77,
    });
    expect(byId.smollm2_1_7b_4k.rows.find((r) => r.id === 'h2o_q4_replay')).toMatchObject({
      primaryMetric: 0.572,
      ppl: 7.99,
    });

    expect(formatConfirmatoryScore(0.788)).toBe('0.788');
    expect(formatConfirmatoryScore(null)).toBe('TBD');

    expect(PRODUCTION_CASE_STUDY.configuredArchitecture).toHaveLength(3);
    expect(PRODUCTION_CASE_STUDY.shortSuiteHighlights).toHaveLength(1);
    expect(PRODUCTION_CASE_STUDY.shortSuiteHighlights[0].value).toBe('30/30 (100%)');
    expect(PRODUCTION_CASE_STUDY.matchedWaves).toHaveLength(3);
    expect(PRODUCTION_CASE_STUDY.matchedWaves.find((w) => w.id === 'wave_15k_c16')).toMatchObject({
      decWinCf: '47.90',
      e2eCf: '26.50',
      sumCf: '187.00',
      ttftP50: '64.70s',
      needles: '16/16',
    });
    expect(PRODUCTION_CASE_STUDY.matchedWaves.find((w) => w.id === 'wave_32k_c4')).toMatchObject({
      decWinCf: '57.51',
      e2eCf: '14.02',
      sumCf: '119.42',
      ttftP50: '31.70s',
      needles: '3/4',
    });
    const wave64k = PRODUCTION_CASE_STUDY.matchedWaves.find((w) => w.id === 'wave_64k_c4');
    expect(wave64k).toMatchObject({
      decWinCf: '38.44',
      e2eCf: '7.35',
      sumCf: '92.77',
      ttftP50: '63.06s',
      needles: '1/4',
    });
    expect(wave64k?.highlight).toBeFalsy();
  });

  it('maps every confirmatory chart point to exactly one Core table row', () => {
    for (const [key, dataset] of Object.entries(contextFoldingParetoData.datasets)) {
      if (dataset.status !== 'confirmatory_locked') continue;
      const matches = CONFIRMATORY_N64_TABLES.filter((table) => table.datasetKey === key);
      expect(matches, key).toHaveLength(1);
      expect(matches[0].rows.map((row) => row.pointId ?? row.id).sort()).toEqual(
        dataset.points.map((point) => point.id).sort(),
      );
    }
  });

  it('distinguishes the two Holm results from exploratory Needle accuracy', () => {
    const notes = CONFIRMATORY_N64_TABLES.flatMap((table) => table.rows.map((row) => row.deltaNote));
    for (const [id, delta, holm] of [
      ['H1', '+6.11 pp', '0.1102'],
      ['H2', '+5.17 pp', '0.1102'],
      ['H3', '+0.05 pp', '0.9892'],
      ['H4', '+4.06 pp', '0.1153'],
      ['H5', '+17.86 pp', '0.00006'],
      ['H6', '+13.24 pp', '0.00006'],
    ]) {
      const note = notes.find((text) => text.startsWith(id + ' vs '));
      expect(note).toContain(delta);
      expect(note).toContain('p_holm=' + holm);
    }
    const core = CONFIRMATORY_N64_TABLES.find((t) => t.id === 'qwen2_5_3b_16k_core')!;
    for (const [id, hits] of [['cf_count_realloc', 62], ['full_kv', 59]] as const) {
      const score = core.rows.find((row) => row.id === id)?.tasks?.sNiah;
      expect(score).toBe(Number((hits / core.sampleCount).toFixed(3)));
    }
    expect(CONFIRMATORY_STATISTICS).toMatch(/Needle comparison.*exploratory/);
  });

  it('keeps engine observations and their limits together', () => {
    expect(PRODUCTION_CASE_STUDY).toMatchObject({
      buildRef: 'ea91082',
      priorBuildRef: 'dd0a1f7',
      decodeGains: '+39.0% at 15K, +19.9% at 32K and +22.7% at 64K.',
    });
    expect(PRODUCTION_CASE_STUDY.contractNote).toContain('v2_calib=0');
    expect(PRODUCTION_CASE_STUDY.contractNote).not.toMatch(/Free RAM|MemAvailable/i);
    expect(PRODUCTION_CASE_STUDY.matchedWavesNote).toMatch(/4-6%.*64K C=4.*1\/4.*E2E unranked/);
  });

  it('keeps paper data free of long dashes, unsupported claims and internal names', () => {
    const copy = JSON.stringify([
      PAPER_TITLE,
      PAPER_SUBTITLE,
      PAPER_DEFINITION,
      PAPER_LICENSES,
      RELEASE_LINKS.RELEASE_STATUS,
      CONFIRMATORY_PLAIN_INTRO,
      CONFIRMATORY_PROTOCOL_SUMMARY,
      CONFIRMATORY_STATISTICS,
      CONFIRMATORY_N64_TABLES,
      CORE_VS_RULER_TRADEOFF,
      PRODUCTION_CASE_STUDY,
      CONCEPT_GUIDE_TOPICS,
      METHOD_GUIDES,
      contextFoldingParetoData,
    ]);
    expect(copy.match(/[\u2012-\u2015]/g)).toBeNull();
    expect(copy).not.toMatch(/O\(1\)|\bH7\b|41f91a0|JJH-1/);
    expect(copy).not.toMatch(/spark1|Phase C\b|\/home\/jake|Paper v0\d/i);
  });
});
