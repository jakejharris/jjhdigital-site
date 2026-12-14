import { describe, expect, it } from 'vitest';
import { decodeAt, decodeLength, decodeStringAt, PRINT_GLYPHS } from '../decode';

describe('deterministic decode utility', () => {
  it('returns exact length and settles completely at decodeLength', () => {
    const label = '7.80x';
    const total = decodeLength(label, 'metric');
    expect(total).toBeGreaterThan(0);
    expect(decodeStringAt(label, total, 'metric', 1)).toBe(label);
    expect(decodeAt(label, total, 'metric', 1).every((c) => c.state === 'settled')).toBe(true);
  });

  it('is strictly deterministic for identical inputs and salts', () => {
    const first = decodeStringAt('Hero 3D', 48, 'control', 3);
    const second = decodeStringAt('Hero 3D', 48, 'control', 3);
    expect(first).toBe(second);
    expect(first.length).toBe('Hero 3D'.length);
  });

  it('locks metric digits to 0-9 tabular numerals and preserves spaces', () => {
    const label = '99.1 MiB';
    const cells = decodeAt(label, 40, 'metric', 2);
    expect(cells).toHaveLength(label.length);
    for (const cell of cells) {
      if (cell.target === ' ') {
        expect(cell.char).toBe(' ');
        expect(cell.state).toBe('settled');
      } else if (cell.target >= '0' && cell.target <= '9' && cell.state === 'head') {
        expect(cell.char).toMatch(/^[0-9]$/);
      }
    }
  });

  it('only emits verified Inter Latin registration marks or target characters', () => {
    const allowed = new Set<string>([...PRINT_GLYPHS, 'H', 'E', 'R', 'O', '3', 'D', 'h', 'e', 'r', 'o', ' ']);
    for (let t = 0; t <= decodeLength('Hero 3D', 'control'); t += 10) {
      const out = decodeStringAt('Hero 3D', t, 'control', 5);
      for (const ch of out) {
        expect(allowed.has(ch)).toBe(true);
      }
    }
  });
});
