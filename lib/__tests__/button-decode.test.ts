import { describe, expect, it } from 'vitest';
import { decodeAt, decodeLength, decodeTiming } from '../button-decode';

describe('button decode math', () => {
  it('computes exact pass durations and handles empty labels', () => {
    expect(decodeLength('', 'hover')).toBe(0);
    expect(decodeLength('M', 'hover')).toBe(decodeTiming.hover.duration);
    expect(decodeLength('Models', 'hover')).toBe(5 * decodeTiming.hover.stagger + decodeTiming.hover.duration);
    expect(decodeLength('Papers', 'confirm')).toBe(5 * decodeTiming.confirm.stagger + decodeTiming.confirm.duration);
  });

  it('sweeps left-to-right deterministically and settles cleanly to the exact label', () => {
    const label = 'Models';
    const total = decodeLength(label, 'hover');

    // Before the wave reaches later letters, they remain pending with their target glyphs.
    const start = decodeAt(label, 0, 'hover', 1);
    expect(start).toHaveLength(label.length);
    expect(start[0].state).toBe('head');
    expect(start[0].char).toBe('·');
    expect(start.slice(1).every((cell) => cell.state === 'pending' && cell.char === cell.target)).toBe(true);

    // Mid-wave: first letter settled, middle letters active in print-head state.
    const mid = decodeAt(label, decodeTiming.hover.duration + 10, 'hover', 1);
    expect(mid[0]).toEqual({ char: 'M', target: 'M', state: 'settled' });
    expect(mid.some((cell) => cell.state === 'head')).toBe(true);

    // At completion: every letter is settled on its exact target character.
    const end = decodeAt(label, total, 'hover', 1);
    expect(end.map((c) => c.char).join('')).toBe(label);
    expect(end.every((c) => c.state === 'settled')).toBe(true);

    // Deterministic for identical inputs.
    expect(decodeAt(label, 84, 'hover', 3)).toEqual(decodeAt(label, 84, 'hover', 3));
  });

  it('preserves whitespace and only emits glyphs from the bundled Inter Latin subset', () => {
    const allowed = /^[A-Za-z0-9 .:/+\-×·]+$/;
    const label = 'Back to JJH DIGITAL';
    const total = decodeLength(label, 'press');
    for (let t = 0; t <= total; t += 17) {
      const cells = decodeAt(label, t, 'press', 2);
      expect(cells[4]).toEqual({ char: ' ', target: ' ', state: 'settled' });
      expect(cells.map((c) => c.char).join('')).toMatch(allowed);
    }
  });
});
