import { describe, expect, it } from 'vitest';
import { contextFoldingParetoData } from '@/lib/papers/context-folding-data';
import {
  classifyWalkthroughGroup,
  computeHeroCameraPose,
  computeWalkthroughCameraPose,
  evaluateSettledBeatFrame,
  evaluateWalkthroughFrame,
  getWalkthroughSteps,
  HERO_GUIDES_MAX_OPACITY,
  interpolateWalkthroughFrames,
  RETRACTED_PILLAR_SCALE,
  sampleWalkthroughCamera,
  selectWalkthroughAnchors,
  stepForWalkthroughTime,
  WALKTHROUGH_CALLOUT_SCALE_THRESHOLD,
  WALKTHROUGH_TOTAL_SEC,
  type WalkthroughStepIndex,
} from '../papers/pareto3d-walkthrough';

const UNICODE_DASH_RE = /[\u2012-\u2015]/;
const FORBIDDEN_TOKENS_RE =
  /\bO\(1\)|\bH7\b|Paper v0\d|\(Ours\)|Context Folding 2\.0|Free RAM|MemAvailable|Frank-Wolfe/i;

describe('3D Pareto 4-beat walkthrough math and grouping', () => {
  const defaultDatasetKey = 'qwen2_5_3b_16k_confirm';
  const defaultDataset = contextFoldingParetoData.datasets[defaultDatasetKey];
  const datasetEntries = Object.entries(contextFoldingParetoData.datasets);

  it('partitions oracle/ol into Group A, baselines into Group B, and ours/ablation into Group C across all 10 datasets', () => {
    expect(datasetEntries.length).toBe(10);
    for (const [, ds] of datasetEntries) {
      const groups = new Set<string>();
      for (const pt of ds.points) {
        const g = classifyWalkthroughGroup(pt);
        groups.add(g);
        if (pt.group === 'oracle' || pt.group === 'ol') expect(g).toBe('A');
        else if (pt.group === 'baseline') expect(g).toBe('B');
        else expect(g).toBe('C');
      }
      expect(groups.has('A')).toBe(true);
      expect(groups.has('B')).toBe(true);
      expect(groups.has('C')).toBe(true);
    }
  });

  it('selects deterministic oracle, primary baseline, and hero anchors for every dataset', () => {
    const anchors = selectWalkthroughAnchors(defaultDataset.points);
    expect(anchors.oracle?.id).toBe('full_kv');
    expect(anchors.primaryBaseline?.id).toBe('h2o_q4_replay');
    expect(anchors.lowestBaseline?.id).toBe('h2o_q4_noreplay');
    expect(anchors.hero?.id).toBe('cf_count_realloc');
    expect(anchors.beatFocusIds).toEqual([
      'full_kv',
      'h2o_q4_replay',
      'cf_count_realloc',
      null,
    ]);
    expect(anchors.beatCalloutIds[0]).toEqual(['full_kv']);
    expect(anchors.beatCalloutIds[1]).toEqual([
      'full_kv',
      'h2o_q4_replay',
      'h2o_q4_noreplay',
    ]);
    expect(anchors.beatCalloutIds[2]).toEqual(['full_kv', 'cf_count_realloc']);
    expect(anchors.beatCalloutIds[3]).toEqual(['full_kv', 'cf_count_realloc']);

    for (const [, ds] of datasetEntries) {
      const a = selectWalkthroughAnchors(ds.points);
      expect(a.oracle).not.toBeNull();
      expect(a.hero).not.toBeNull();
      expect(a.primaryBaseline).not.toBeNull();
      expect(a.beatFocusIds[3]).toBeNull();
    }
  });

  it('choreographs Group A -> Group B -> Group C + frontier ridge -> settled across the 8.8s timeline', () => {
    const pts = defaultDataset.points;

    // Start of Beat 0: all pillars retracted, ridge hidden
    const start0 = evaluateWalkthroughFrame(0.0, pts);
    expect(start0.step).toBe(0);
    expect(start0.pillarScales.get('full_kv')).toBe(RETRACTED_PILLAR_SCALE);
    expect(start0.pillarScales.get('h2o_q4_replay')).toBe(RETRACTED_PILLAR_SCALE);
    expect(start0.pillarScales.get('cf_count_realloc')).toBe(RETRACTED_PILLAR_SCALE);
    expect(start0.frontierReveal).toBe(0);
    expect(start0.heroGuidesOpacity).toBe(0);

    // End of Beat 0: Group A at 1.0, Groups B & C still retracted below callout threshold
    const settled0 = evaluateSettledBeatFrame(0, pts);
    expect(settled0.step).toBe(0);
    expect(settled0.pillarScales.get('full_kv')).toBeCloseTo(1, 5);
    expect(settled0.pillarScales.get('h2o_q4_replay')).toBe(RETRACTED_PILLAR_SCALE);
    expect(settled0.pillarScales.get('cf_count_realloc')).toBe(RETRACTED_PILLAR_SCALE);
    expect(settled0.pillarScales.get('h2o_q4_replay')!).toBeLessThan(
      WALKTHROUGH_CALLOUT_SCALE_THRESHOLD,
    );
    expect(settled0.frontierReveal).toBe(0);
    expect(settled0.heroGuidesOpacity).toBe(0);
    expect(settled0.focusPointId).toBe('full_kv');

    // End of Beat 1: Groups A & B at 1.0, Group C still retracted, ridge still 0
    const settled1 = evaluateSettledBeatFrame(1, pts);
    expect(settled1.step).toBe(1);
    expect(settled1.pillarScales.get('full_kv')).toBeCloseTo(1, 5);
    expect(settled1.pillarScales.get('h2o_q4_replay')).toBeCloseTo(1, 5);
    expect(settled1.pillarScales.get('h2o_q4_noreplay')).toBeCloseTo(1, 5);
    expect(settled1.pillarScales.get('cf_count_realloc')).toBe(RETRACTED_PILLAR_SCALE);
    expect(settled1.frontierReveal).toBe(0);
    expect(settled1.heroGuidesOpacity).toBe(0);
    expect(settled1.focusPointId).toBe('h2o_q4_replay');

    // Mid Beat 2 (t = 5.95s -> tLocal = 1.55s): Group C risen, ridge revealed, pulse active
    const mid2 = evaluateWalkthroughFrame(5.95, pts);
    expect(mid2.step).toBe(2);
    expect(mid2.pillarScales.get('cf_count_realloc')).toBeCloseTo(1, 5);
    expect(mid2.frontierReveal).toBeCloseTo(1, 5);
    expect(mid2.frontierPulse).toBeGreaterThan(0.25);
    expect(mid2.frontierPulse).toBeLessThanOrEqual(0.3001);
    expect(mid2.heroGuidesOpacity).toBeCloseTo(HERO_GUIDES_MAX_OPACITY, 5);

    // End of Beat 2: pulse settled back to 0, all groups 1.0, focus on hero
    const settled2 = evaluateSettledBeatFrame(2, pts);
    expect(settled2.step).toBe(2);
    expect(settled2.pillarScales.get('cf_count_realloc')).toBeCloseTo(1, 5);
    expect(settled2.frontierReveal).toBeCloseTo(1, 5);
    expect(settled2.frontierPulse).toBe(0);
    expect(settled2.heroGuidesOpacity).toBeCloseTo(HERO_GUIDES_MAX_OPACITY, 5);
    expect(settled2.focusPointId).toBe('cf_count_realloc');

    // End of Beat 3 (settled): all pillars 1.0, ridge 1.0, focus null
    const settled3 = evaluateSettledBeatFrame(3, pts);
    expect(settled3.step).toBe(3);
    for (const pt of pts) {
      expect(settled3.pillarScales.get(pt.id)).toBeCloseTo(1, 5);
    }
    expect(settled3.frontierReveal).toBe(1);
    expect(settled3.frontierPulse).toBe(0);
    expect(settled3.focusPointId).toBeNull();
  });

  it('interpolates smoothly between arbitrary beats for manual step jumps', () => {
    const pts = defaultDataset.points;
    const from3 = evaluateSettledBeatFrame(3, pts);
    const to0 = evaluateSettledBeatFrame(0, pts);

    const mid = interpolateWalkthroughFrames(from3, to0, 0.5);
    expect(mid.step).toBe(0);
    expect(mid.pillarScales.get('full_kv')).toBeCloseTo(1, 5);
    expect(mid.pillarScales.get('cf_count_realloc')).toBeCloseTo((1 + RETRACTED_PILLAR_SCALE) / 2, 4);
    expect(mid.frontierReveal).toBeCloseTo(0.5, 4);
    expect(mid.heroGuidesOpacity).toBeCloseTo(HERO_GUIDES_MAX_OPACITY / 2, 4);
  });

  it('computes canonical hero camera on Beat 3 and finite aspect-scaled poses across all beats', () => {
    for (const aspect of [0.78, 1.0, 1.6]) {
      const canonical = computeHeroCameraPose(aspect);
      const beat3 = computeWalkthroughCameraPose(3, aspect);
      expect(beat3.pos.distanceTo(canonical.pos)).toBeLessThan(1e-6);
      expect(beat3.target.distanceTo(canonical.target)).toBeLessThan(1e-6);

      const endSample = sampleWalkthroughCamera(WALKTHROUGH_TOTAL_SEC, aspect);
      expect(endSample.pos.distanceTo(canonical.pos)).toBeLessThan(1e-6);
      expect(endSample.target.distanceTo(canonical.target)).toBeLessThan(1e-6);

      for (const step of [0, 1, 2, 3] as WalkthroughStepIndex[]) {
        const pose = computeWalkthroughCameraPose(step, aspect);
        expect(Number.isFinite(pose.pos.x)).toBe(true);
        expect(Number.isFinite(pose.pos.y)).toBe(true);
        expect(Number.isFinite(pose.pos.z)).toBe(true);
        const dist = pose.pos.distanceTo(pose.target);
        expect(dist).toBeGreaterThan(12);
        expect(dist).toBeLessThan(52);
      }
    }

    expect(stepForWalkthroughTime(0)).toBe(0);
    expect(stepForWalkthroughTime(2.19)).toBe(0);
    expect(stepForWalkthroughTime(2.2)).toBe(1);
    expect(stepForWalkthroughTime(4.4)).toBe(2);
    expect(stepForWalkthroughTime(6.6)).toBe(3);
    expect(stepForWalkthroughTime(8.8)).toBe(3);
  });

  it('produces exact default captions and dataset-synced captions with zero Unicode dashes or forbidden tokens across all 10 datasets', () => {
    const defaultSteps = getWalkthroughSteps(
      defaultDatasetKey,
      defaultDataset,
      datasetEntries.length,
    );
    expect(defaultSteps.map((s) => s.buttonLabel)).toEqual([
      'Full KV',
      'Eviction at 8x',
      'Folding ridge',
      'Explore all',
    ]);
    expect(defaultSteps[0].caption).toContain('576.0 MiB');
    expect(defaultSteps[0].caption).toContain('89.1% retrieval');
    expect(defaultSteps[0].caption).toContain('88.7% aggregation');
    expect(defaultSteps[0].caption).toContain('0.843 M4C');
    expect(defaultSteps[1].caption).toContain('72.0 MiB');
    expect(defaultSteps[1].caption).toContain('25.0% retrieval');
    expect(defaultSteps[1].caption).toContain('59.8% aggregation');
    expect(defaultSteps[2].caption).toContain('71.99 MiB');
    expect(defaultSteps[2].caption).toContain('CF-Count-Realloc');
    expect(defaultSteps[2].caption).toContain('71.9% retrieval');
    expect(defaultSteps[2].caption).toContain('79.5% aggregation');
    expect(defaultSteps[3].caption).toContain('all 10 benchmark datasets');

    for (const [key, ds] of datasetEntries) {
      const steps = getWalkthroughSteps(key, ds, datasetEntries.length);
      expect(steps).toHaveLength(4);
      if (key !== defaultDatasetKey) {
        expect(steps[1].buttonLabel).toBe('Baselines');
      }
      for (const s of steps) {
        expect(s.buttonLabel).not.toMatch(UNICODE_DASH_RE);
        expect(s.caption).not.toMatch(UNICODE_DASH_RE);
        expect(s.buttonLabel).not.toMatch(FORBIDDEN_TOKENS_RE);
        expect(s.caption).not.toMatch(FORBIDDEN_TOKENS_RE);
      }
    }
  });
});
