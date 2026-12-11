import { describe, expect, it } from 'vitest';
import {
  causalAttentionLinks,
  deterministicLogitGlyph,
  MODEL_LOGIT_GLYPHS,
  MODEL_STATES,
  modelDecodeTotalMs,
  modelQuantPhase,
  nextCyclicIndex,
  PAPER_FACES,
  PAPER_PIP_SLOTS,
} from '../masthead-type';

describe('masthead-type pure definitions and math', () => {
  it('defines 6 editorial faces for Papers mapped 1:1 to die pips 1..6', () => {
    expect(PAPER_FACES).toHaveLength(6);
    expect(PAPER_FACES.map((f) => f.pips)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(PAPER_FACES[0].fontRole).toBe('display');
    expect(PAPER_FACES[0].weight).toBe(400);
    for (const face of PAPER_FACES) {
      expect(PAPER_PIP_SLOTS[face.pips]).toHaveLength(face.pips);
      expect(face.label).not.toContain('—');
      expect(face.code).not.toContain('—');
    }
  });

  it('defines 6 distinct AI-model precision/inference states for Models with valid 3x3 matrices', () => {
    expect(MODEL_STATES).toHaveLength(6);
    expect(MODEL_STATES[0].fontRole).toBe('display');
    expect(MODEL_STATES[0].weight).toBe(400);
    const ids = new Set(MODEL_STATES.map((s) => s.id));
    expect(ids.size).toBe(6);
    for (const state of MODEL_STATES) {
      expect(state.matrix).toHaveLength(9);
      expect(state.matrix.some((cell) => cell === 2)).toBe(true);
      expect(state.label).not.toContain('—');
      expect(state.precision).not.toContain('—');
    }
  });

  it('cycles indices cleanly and deterministically', () => {
    expect(nextCyclicIndex(0, 6)).toBe(1);
    expect(nextCyclicIndex(5, 6)).toBe(0);
    expect(nextCyclicIndex(0, 0)).toBe(0);
  });

  it('computes autoregressive decode length and coarse-to-fine quantization phases', () => {
    expect(modelDecodeTotalMs(0)).toBe(0);
    expect(modelDecodeTotalMs(6)).toBe(5 * 68 + 320);

    expect(modelQuantPhase(0, 3)).toEqual({
      source: 'from',
      pitch: 1,
      accentBand: false,
      logitTick: false,
    });
    expect(modelQuantPhase(0.2, 4).source).toBe('from');
    expect(modelQuantPhase(0.2, 4).pitch).toBe(4);
    expect(modelQuantPhase(0.4, 4)).toEqual({
      source: 'to',
      pitch: 4,
      accentBand: true,
      logitTick: true,
    });
    expect(modelQuantPhase(0.9, 4)).toEqual({
      source: 'to',
      pitch: 1,
      accentBand: false,
      logitTick: false,
    });
    expect(modelQuantPhase(1, 4)).toEqual({
      source: 'to',
      pitch: 1,
      accentBand: false,
      logitTick: false,
    });
  });

  it('builds strictly causal attention links with exactly one strong accent head', () => {
    expect(causalAttentionLinks(0, 1)).toEqual([]);
    for (let g = 1; g < 6; g++) {
      const links = causalAttentionLinks(g, 3);
      expect(links.length).toBeGreaterThan(0);
      expect(links.length).toBeLessThanOrEqual(3);
      expect(links.every((l) => l.fromGlyph < g && l.toGlyph === g)).toBe(true);
      expect(links.filter((l) => l.strong)).toHaveLength(1);
    }
  });

  it('picks deterministic logit glyphs exclusively from verified Inter Latin glyphs', () => {
    const allowed = new Set<string>(MODEL_LOGIT_GLYPHS);
    for (let g = 0; g < 6; g++) {
      for (let step = 0; step < 8; step++) {
        const ch = deterministicLogitGlyph(g, step, 2);
        expect(allowed.has(ch)).toBe(true);
        expect(deterministicLogitGlyph(g, step, 2)).toBe(ch);
      }
    }
  });
});
