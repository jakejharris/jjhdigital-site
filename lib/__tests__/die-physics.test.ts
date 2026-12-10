import { describe, expect, it, vi } from 'vitest';
import {
  buildAsciiBurstKeyframes,
  buildBounceKeyframes,
  buildVoxelBurstKeyframes,
  createBounceBag,
  createCornerBag,
  DIE_ASCII_BACK_COUNT,
  DIE_ASCII_COUNT,
  DIE_ASCII_FRONT_COUNT,
  DIE_ASCII_GLYPHS,
  DIE_BOUNCE_PROFILES,
  DIE_CORNERS,
  DIE_VOXEL_COUNT,
  faceOrientation,
  restingCubeTransform,
  selectBounceId,
  type BounceId,
  type DieCorner,
} from '../die-physics';

function seededUint32(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state >>> 0;
  };
}

describe('3D die physics', () => {
  it('provides at least 6 distinct craps-table bounce profiles with positive durations', () => {
    expect(DIE_BOUNCE_PROFILES.length).toBeGreaterThanOrEqual(6);
    const ids = new Set(DIE_BOUNCE_PROFILES.map((p) => p.id));
    expect(ids.size).toBe(DIE_BOUNCE_PROFILES.length);
    for (const profile of DIE_BOUNCE_PROFILES) {
      expect(profile.duration).toBeGreaterThanOrEqual(500);
      expect(profile.duration).toBeLessThanOrEqual(1000);
    }
  });

  it('draws from a shuffled bag with zero consecutive repeats and full 6-profile coverage every 6 rolls', () => {
    const mathRandomSpy = vi.spyOn(Math, 'random');
    try {
      const bag = createBounceBag();
      let last: BounceId | undefined;
      for (let cycle = 0; cycle < 20; cycle++) {
        const block = new Set<BounceId>();
        for (let step = 0; step < 6; step++) {
          const chosen = selectBounceId(cycle * 6 + step + 1, 1, 2, last, bag);
          expect(chosen).not.toBe(last);
          block.add(chosen);
          last = chosen;
        }
        expect(block.size).toBe(6);
      }
      expect(mathRandomSpy).not.toHaveBeenCalled();
    } finally {
      mathRandomSpy.mockRestore();
    }
  });

  it('varies bounce order across independent seeded draws and never calls Math.random', () => {
    const mathRandomSpy = vi.spyOn(Math, 'random');
    try {
      const sequences = [0x12345678, 0x9e3779b9, 0xdeadbeef, 0x42424242].map((seed) => {
        const bag = createBounceBag(seededUint32(seed));
        return Array.from({ length: 6 }, () => bag.next()).join(',');
      });
      expect(new Set(sequences).size).toBeGreaterThanOrEqual(3);
      expect(mathRandomSpy).not.toHaveBeenCalled();
    } finally {
      mathRandomSpy.mockRestore();
    }
  });

  it('falls back cleanly when global crypto is unavailable without calling Math.random', () => {
    const mathRandomSpy = vi.spyOn(Math, 'random');
    const originalCrypto = globalThis.crypto;
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
    try {
      const bag = createBounceBag();
      let last: BounceId | undefined;
      const seen = new Set<BounceId>();
      for (let i = 0; i < 12; i++) {
        const next = bag.next(last);
        expect(next).not.toBe(last);
        seen.add(next);
        last = next;
      }
      expect(seen.size).toBe(6);
      expect(mathRandomSpy).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(globalThis, 'crypto', { value: originalCrypto, configurable: true });
      mathRandomSpy.mockRestore();
    }
  });

  it('cycles all 4 corruption corners without consecutive repeats', () => {
    const bag = createCornerBag(seededUint32(0x7777));
    let last: DieCorner | undefined;
    for (let cycle = 0; cycle < 8; cycle++) {
      const seen = new Set<DieCorner>();
      for (let step = 0; step < 4; step++) {
        const corner = bag.next(last);
        expect(corner).not.toBe(last);
        seen.add(corner);
        last = corner;
      }
      expect(seen.size).toBe(DIE_CORNERS.length);
    }
  });

  it('builds integer-snapped voxel corner-corruption keyframes that start and settle hidden', () => {
    for (const corner of DIE_CORNERS) {
      const burst = buildVoxelBurstKeyframes(corner, 22, 760);
      expect(burst.corner).toBe(corner);
      expect(burst.voxels).toHaveLength(DIE_VOXEL_COUNT);
      expect(burst.duration).toBeLessThanOrEqual(760);

      const tones = new Set(burst.voxels.map((v) => v.tone));
      expect(tones.has('accent')).toBe(true);
      expect(tones.has('ink')).toBe(true);

      for (const voxel of burst.voxels) {
        expect(Number.isInteger(voxel.size)).toBe(true);
        expect(voxel.size).toBeGreaterThanOrEqual(2);
        expect(voxel.size).toBeLessThanOrEqual(4);
        expect(voxel.keyframes[0].offset).toBe(0);
        expect(voxel.keyframes[0].opacity).toBe(0);
        expect(voxel.keyframes[voxel.keyframes.length - 1].offset).toBe(1);
        expect(voxel.keyframes[voxel.keyframes.length - 1].opacity).toBe(0);
        for (const frame of voxel.keyframes) {
          expect(String(frame.transform)).toMatch(/^translate3d\(-?\d+px, -?\d+px, 0px\)$/);
        }
      }
    }

    // 36px loupe scales integer sizes cleanly above 22px defaults and tracks bounce trajectory.
    const loupeBurst = buildVoxelBurstKeyframes('tr', 36, 760, 'high-toss');
    expect(Math.max(...loupeBurst.voxels.map((v) => v.size))).toBeGreaterThan(4);
    for (const voxel of loupeBurst.voxels) {
      for (const frame of voxel.keyframes) {
        expect(String(frame.transform)).toMatch(/^translate3d\(-?\d+px, -?\d+px, 0px\)$/);
      }
    }
  });

  it('lands every bounce trajectory cleanly on the exact target face orientation (1..7)', () => {
    for (const profile of DIE_BOUNCE_PROFILES) {
      for (const fromPips of [1, 3, 6, 7]) {
        for (const toPips of [1, 2, 3, 4, 5, 6, 7]) {
          const result = buildBounceKeyframes(profile.id, fromPips, toPips, 11);
          expect(result.cubeKeyframes.length).toBeGreaterThanOrEqual(6);
          expect(result.shadowKeyframes.length).toBe(result.cubeKeyframes.length);
          expect(result.cubeKeyframes[0].offset).toBe(0);
          expect(result.cubeKeyframes[result.cubeKeyframes.length - 1].offset).toBe(1);

          const finalTransform = String(result.cubeKeyframes[result.cubeKeyframes.length - 1].transform);
          const target = faceOrientation(toPips);
          const match = /translate3d\(([^,]+),\s*([^,]+),\s*([^)]+)\)\s*rotateX\(([^)]+)deg\)\s*rotateY\(([^)]+)deg\)\s*rotateZ\(([^)]+)deg\)/.exec(finalTransform);
          expect(match, `${profile.id} ${fromPips}->${toPips}: ${finalTransform}`).not.toBeNull();
          const [, x, y, z, rx, ry, rz] = match!;
          expect(parseFloat(x)).toBeCloseTo(0, 2);
          expect(parseFloat(y)).toBeCloseTo(0, 2);
          expect(parseFloat(z)).toBeCloseTo(-11, 2);
          // Final angles must be congruent modulo 360 to the canonical resting orientation.
          const normAngle = (deg: number) => ((Math.round(deg) % 360) + 360) % 360;
          expect(normAngle(parseFloat(rx))).toBe(normAngle(target.rx));
          expect(normAngle(parseFloat(ry))).toBe(normAngle(target.ry));
          expect(normAngle(parseFloat(rz))).toBe(0);
        }
      }
    }
  });

  it('produces crisp resting transforms aligned to z = -halfSize (default 18px for 36px die)', () => {
    expect(restingCubeTransform(1)).toBe('translate3d(0px, 0px, -18px) rotateX(0deg) rotateY(0deg) rotateZ(0deg)');
    expect(restingCubeTransform(1, 11)).toBe('translate3d(0px, 0px, -11px) rotateX(0deg) rotateY(0deg) rotateZ(0deg)');
    expect(restingCubeTransform(7, 11)).toBe('translate3d(0px, 0px, -11px) rotateX(0deg) rotateY(0deg) rotateZ(0deg)');
    expect(restingCubeTransform(4, 18)).toContain('rotateX(90deg) rotateY(0deg)');
    expect(restingCubeTransform(6, 18)).toContain('rotateX(0deg) rotateY(180deg)');
  });

  it('builds layered back+front ASCII burst keyframes using verified Inter glyphs without Math.random', () => {
    const mathRandomSpy = vi.spyOn(Math, 'random');
    try {
      expect(DIE_ASCII_BACK_COUNT).toBe(3);
      expect(DIE_ASCII_FRONT_COUNT).toBe(3);
      expect(DIE_ASCII_COUNT).toBe(6);

      for (const corner of DIE_CORNERS) {
        const ascii = buildAsciiBurstKeyframes(corner, 36, 760, 'high-toss', 3);
        expect(ascii.corner).toBe(corner);
        expect(ascii.duration).toBeLessThanOrEqual(760);
        expect(ascii.chars).toHaveLength(6);

        const back = ascii.chars.filter((c) => c.layer === 'back');
        const front = ascii.chars.filter((c) => c.layer === 'front');
        expect(back).toHaveLength(3);
        expect(front).toHaveLength(3);
        expect(back.map((c) => c.layerIndex)).toEqual([0, 1, 2]);
        expect(front.map((c) => c.layerIndex)).toEqual([0, 1, 2]);

        const glyphs = new Set(ascii.chars.map((c) => c.glyph));
        expect(glyphs.size).toBe(6);
        for (const spec of ascii.chars) {
          expect(DIE_ASCII_GLYPHS).toContain(spec.glyph);
          expect(spec.keyframes[0].offset).toBe(0);
          expect(spec.keyframes[0].opacity).toBe(0);
          expect(spec.keyframes[spec.keyframes.length - 1].offset).toBe(1);
          expect(spec.keyframes[spec.keyframes.length - 1].opacity).toBe(0);
          for (let i = 0; i < spec.keyframes.length - 1; i++) {
            expect(spec.keyframes[i].easing).toBe('steps(1, end)');
          }
          for (const frame of spec.keyframes) {
            expect(String(frame.transform)).toMatch(/^translate3d\(-?\d+px, -?\d+px, 0px\)$/);
          }
        }
      }

      // Deterministic across repeated calls, varies across rolls.
      const roll1 = buildAsciiBurstKeyframes('tr', 36, 740, 'rail-carom', 1).chars.map((c) => c.glyph).join('');
      const roll1Again = buildAsciiBurstKeyframes('tr', 36, 740, 'rail-carom', 1).chars.map((c) => c.glyph).join('');
      const roll2 = buildAsciiBurstKeyframes('tr', 36, 740, 'rail-carom', 2).chars.map((c) => c.glyph).join('');
      expect(roll1).toBe(roll1Again);
      expect(roll1).not.toBe(roll2);
      expect(mathRandomSpy).not.toHaveBeenCalled();
    } finally {
      mathRandomSpy.mockRestore();
    }
  });
});
