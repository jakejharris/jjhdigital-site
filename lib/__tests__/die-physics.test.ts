import { describe, expect, it } from 'vitest';
import {
  buildBounceKeyframes,
  DIE_BOUNCE_PROFILES,
  faceOrientation,
  restingCubeTransform,
  selectBounceId,
  type BounceId,
} from '../die-physics';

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

  it('cycles through all 6 bounces deterministically without consecutive repeats', () => {
    const seen = new Set<BounceId>();
    let last: BounceId | undefined;
    for (let roll = 1; roll <= 18; roll++) {
      const fromPips = ((roll - 1) % 6) + 1;
      const toPips = (roll % 6) + 1;
      const chosen = selectBounceId(roll, fromPips, toPips, last);
      expect(chosen).not.toBe(last);
      seen.add(chosen);
      last = chosen;
    }
    expect(seen.size).toBe(6);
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

  it('produces crisp resting transforms aligned to z = -halfSize', () => {
    expect(restingCubeTransform(1, 11)).toBe('translate3d(0px, 0px, -11px) rotateX(0deg) rotateY(0deg) rotateZ(0deg)');
    expect(restingCubeTransform(7, 11)).toBe('translate3d(0px, 0px, -11px) rotateX(0deg) rotateY(0deg) rotateZ(0deg)');
    expect(restingCubeTransform(4, 11)).toContain('rotateX(90deg) rotateY(0deg)');
    expect(restingCubeTransform(6, 11)).toContain('rotateX(0deg) rotateY(180deg)');
  });
});
