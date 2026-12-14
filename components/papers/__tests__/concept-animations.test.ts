import { describe, expect, it } from 'vitest';
import {
  EXEMPLAR_FOLDING_SPEC,
  KV_MEMORY_WALL_SPEC,
  PHASE_ANGLES_DEG,
  SNAPSHOT_RESTORE_SPEC,
  SPARK_CAPACITY_SPEC,
  VERBATIM_REPLAY_SPEC,
  activeBeatForTime,
  clamp01,
  computeReplayTransactionState,
  computeRopeMeanVector,
  easeInOutCubic,
  easeOutCubic,
  lerp,
  segProgress,
} from '../ConceptAnimations';

const ALL_SPECS = [
  KV_MEMORY_WALL_SPEC,
  EXEMPLAR_FOLDING_SPEC,
  VERBATIM_REPLAY_SPEC,
  SNAPSHOT_RESTORE_SPEC,
  SPARK_CAPACITY_SPEC,
] as const;

describe('ConceptAnimations timelines, conservation, vector math, and copy hygiene', () => {
  it('defines five distinct figures with monotonically ordered 3-beat timelines', () => {
    expect(ALL_SPECS.map((s) => s.id)).toEqual([
      'kv-memory-wall',
      'exemplar-folding',
      'verbatim-replay',
      'snapshot-restore',
      'spark-capacity',
    ]);
    expect(ALL_SPECS.map((s) => s.figureNumber)).toEqual([1, 2, 3, 5, 6]);

    for (const spec of ALL_SPECS) {
      expect(spec.beats).toHaveLength(3);
      expect(spec.rest).toBe(spec.duration);
      expect(spec.duration).toBeGreaterThan(0);

      const [b0, b1, b2] = spec.beats;
      expect(b0.start).toBe(0);
      expect(b0.end).toBeGreaterThan(b0.start);
      expect(b1.start).toBeGreaterThan(b0.end);
      expect(b1.end).toBeGreaterThan(b1.start);
      expect(b2.start).toBeGreaterThan(b1.end);
      expect(b2.end).toBe(spec.rest);

      expect(activeBeatForTime(0, spec.beats)).toBe(0);
      expect(activeBeatForTime(b0.end, spec.beats)).toBe(0);
      expect(activeBeatForTime(b1.start, spec.beats)).toBe(1);
      expect(activeBeatForTime(b1.end, spec.beats)).toBe(1);
      expect(activeBeatForTime(b2.start, spec.beats)).toBe(2);
      expect(activeBeatForTime(spec.rest, spec.beats)).toBe(2);
    }
  });

  it('keeps timeline easing and progress math bounded and monotonic', () => {
    expect(clamp01(-0.5)).toBe(0);
    expect(clamp01(0.42)).toBe(0.42);
    expect(clamp01(1.8)).toBe(1);

    expect(lerp(10, 30, 0)).toBe(10);
    expect(lerp(10, 30, 0.5)).toBe(20);
    expect(lerp(10, 30, 1)).toBe(30);

    expect(segProgress(1.0, 2.0, 4.0)).toBe(0);
    expect(segProgress(3.0, 2.0, 4.0)).toBe(0.5);
    expect(segProgress(5.0, 2.0, 4.0)).toBe(1);
    expect(segProgress(2.0, 2.0, 2.0)).toBe(1);

    let prevOut = 0;
    let prevInOut = 0;
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      const o = easeOutCubic(u);
      const io = easeInOutCubic(u);
      expect(o).toBeGreaterThanOrEqual(prevOut);
      expect(io).toBeGreaterThanOrEqual(prevInOut);
      expect(o).toBeLessThanOrEqual(1);
      expect(io).toBeLessThanOrEqual(1);
      prevOut = o;
      prevInOut = io;
    }
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
  });

  it('conserves folded integer multiplicity exactly across the entire Figure 3 timeline', () => {
    const phasesSeen = new Set<string>();
    for (let i = 0; i <= 120; i++) {
      const t = (i / 120) * VERBATIM_REPLAY_SPEC.duration;
      const tx = computeReplayTransactionState(t);
      phasesSeen.add(tx.phase);
      const visibleSum = tx.slots.reduce((acc, s) => acc + s.count, 0);
      expect(visibleSum, `Conservation broken at t=${t.toFixed(3)}`).toBe(tx.totalFolded);
      expect(tx.totalFolded).toBe(12);
    }
    // Specifically check t = 7.75 (mid-transaction) and all 3 phases occurred cleanly.
    const midTx = computeReplayTransactionState(7.75);
    expect(midTx.slots.reduce((acc, s) => acc + s.count, 0)).toBe(12);
    expect(phasesSeen).toEqual(new Set(['full_store', 'victims_folded', 'committed']));
  });

  it('computes Figure 2 RoPE mean vector norm directly from PHASE_ANGLES_DEG', () => {
    const mean = computeRopeMeanVector(PHASE_ANGLES_DEG);
    const expectedX =
      PHASE_ANGLES_DEG.reduce((s, d) => s + Math.cos((d * Math.PI) / 180), 0) /
      PHASE_ANGLES_DEG.length;
    const expectedY =
      PHASE_ANGLES_DEG.reduce((s, d) => s + Math.sin((d * Math.PI) / 180), 0) /
      PHASE_ANGLES_DEG.length;
    expect(mean.meanX).toBeCloseTo(expectedX, 10);
    expect(mean.meanY).toBeCloseTo(expectedY, 10);
    expect(mean.norm).toBeCloseTo(Math.hypot(expectedX, expectedY), 10);
    expect(mean.norm).toBeCloseTo(0.104, 3);
  });

  it('contains zero long dashes and zero forbidden internal tokens across all specs', () => {
    const serialized = JSON.stringify(ALL_SPECS);
    expect(serialized.match(/[\u2012-\u2015]/g)).toBeNull();
    expect(serialized).not.toMatch(/O\(1\)|\bH7\b|41f91a0|JJH-1/);
    expect(serialized).not.toMatch(
      /spark1|Phase C\b|\/home\/jake|Paper v0\d|\(Ours\)|Context Folding 2\.0|Free RAM|MemAvailable|Frank-Wolfe/i,
    );
  });
});
