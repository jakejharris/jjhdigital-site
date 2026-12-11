import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createFrontierRidge, placeFrontierTip } from '../papers/pareto3d-frontier';

// A ridge with a long level run and a short steep drop, like the sealed 4K frontier.
function sampleRidge() {
  return createFrontierRidge([
    { pos: new THREE.Vector3(-4, 6, -4), collarHalf: 0.32 },
    { pos: new THREE.Vector3(3, 6.5, -3), collarHalf: 0.4 },
    { pos: new THREE.Vector3(3.2, 5, 1), collarHalf: 0.24 },
  ]);
}

// One CSS pixel covers 0.03 world units at any depth: enough for deterministic radii.
const worldPerPixel = () => 0.03;

function rayToward(target: THREE.Vector3, origin = new THREE.Vector3(18, 14, 19)) {
  return new THREE.Ray(origin, target.clone().sub(origin).normalize());
}

describe('3D Pareto frontier ridge', () => {
  it('builds two draw calls of solid geometry at rest and hides the curtain until hovered', () => {
    const ridge = sampleRidge();
    ridge.applyTheme(new THREE.Color('#963e2c'), new THREE.Color('#292722'), false);
    ridge.update(1, 0);

    const visible = ridge.group.children.filter((child) => child.visible);
    expect(ridge.segmentCount).toBe(2);
    expect(ridge.group.children).toHaveLength(4);
    expect(visible).toHaveLength(2);

    ridge.setActiveSegment(0);
    ridge.update(1, 1);
    expect(ridge.group.children.filter((child) => child.visible)).toHaveLength(4);
  });

  it('anchors the beam on the exact frontier vertices once fully revealed', () => {
    const ridge = sampleRidge();
    ridge.update(1, 0);
    const solid = ridge.group.children[0] as THREE.Mesh;
    const position = solid.geometry.getAttribute('position');

    // Corners 0..3 of the first beam box surround vertex 0; corners 4..7 surround vertex 1.
    const centre = (from: number) => {
      const c = new THREE.Vector3();
      for (let i = from; i < from + 4; i++) c.add(new THREE.Vector3().fromBufferAttribute(position, i));
      return c.multiplyScalar(0.25);
    };
    expect(centre(0).distanceTo(new THREE.Vector3(-4, 6, -4))).toBeLessThan(1e-5);
    expect(centre(4).distanceTo(new THREE.Vector3(3, 6.5, -3))).toBeLessThan(1e-5);

    // Before the entrance starts, the beam has no length at all.
    ridge.update(0, 0);
    expect(centre(4).distanceTo(new THREE.Vector3(-4, 6, -4))).toBeLessThan(1e-5);
  });

  it('picks the hovered segment through a generous hit tube and misses empty space', () => {
    const ridge = sampleRidge();
    const onFirst = ridge.pickAt(0, 0.4).point;

    const direct = ridge.pick(rayToward(onFirst), worldPerPixel, 14);
    expect(direct?.segment).toBe(0);
    expect(direct?.t).toBeCloseTo(0.4, 1);
    expect(direct?.pixelGap).toBeLessThan(1);

    // 0.3 world units (10px here) off the beam is still inside the 14px tube.
    const near = ridge.pick(
      rayToward(onFirst.clone().add(new THREE.Vector3(0, 0.3, 0))),
      worldPerPixel,
      14,
    );
    expect(near?.segment).toBe(0);
    expect(near?.pixelGap).toBeGreaterThan(5);

    const onSecond = ridge.pickAt(1, 0.5).point;
    expect(ridge.pick(rayToward(onSecond), worldPerPixel, 14)?.segment).toBe(1);

    const far = onFirst.clone().add(new THREE.Vector3(0, 2.5, 0));
    expect(ridge.pick(rayToward(far), worldPerPixel, 14)).toBeNull();
  });

  it('puts the keyboard handle at the middle of the longest segment', () => {
    const ridge = sampleRidge();
    expect(ridge.midpoint.segment).toBe(0);
    expect(ridge.midpoint.t).toBe(0.5);
    expect(ridge.midpoint.point.distanceTo(new THREE.Vector3(-0.5, 6.25, -3.5))).toBeLessThan(1e-6);
    expect(ridge.vertexAt(2).equals(new THREE.Vector3(3.2, 5, 1))).toBe(true);
  });

  it('refuses a ridge with fewer than two vertices', () => {
    expect(() =>
      createFrontierRidge([{ pos: new THREE.Vector3(), collarHalf: 0.3 }]),
    ).toThrow();
  });
});

describe('frontier tooltip placement', () => {
  const stage = { stageWidth: 342, stageHeight: 374, pad: 8, gap: 16 };
  const size = { width: 292, height: 222 };

  it('never leaves the stage, wherever the anchor is', () => {
    for (let x = -40; x <= 380; x += 21) {
      for (let y = -40; y <= 420; y += 23) {
        const { left, top } = placeFrontierTip({ anchorX: x, anchorY: y, ...size, ...stage });
        expect(left).toBeGreaterThanOrEqual(stage.pad);
        expect(top).toBeGreaterThanOrEqual(stage.pad);
        expect(left + size.width).toBeLessThanOrEqual(stage.stageWidth - stage.pad);
        expect(top + size.height).toBeLessThanOrEqual(stage.stageHeight - stage.pad);
      }
    }
  });

  it('sits above the anchor when there is room and below when there is not', () => {
    const wide = { stageWidth: 1024, stageHeight: 540, pad: 12, gap: 20 };
    const plate = { width: 308, height: 220 };

    const above = placeFrontierTip({ anchorX: 500, anchorY: 400, ...plate, ...wide });
    expect(above).toEqual({ left: 346, top: 160 });

    const below = placeFrontierTip({ anchorX: 500, anchorY: 120, ...plate, ...wide });
    expect(below).toEqual({ left: 346, top: 140 });
  });

  it('moves beside the anchor to keep the hovered stretch of ridge readable', () => {
    const wide = { stageWidth: 1024, stageHeight: 540, pad: 12, gap: 20 };
    const plate = { width: 308, height: 220 };
    // A steep segment that runs straight down the middle of the stage.
    const keepClear = { left: 490, top: 60, right: 530, bottom: 420 };
    const { left, top } = placeFrontierTip({
      anchorX: 510,
      anchorY: 240,
      ...plate,
      ...wide,
      keepClear,
    });
    const overlapsX = left < keepClear.right && left + plate.width > keepClear.left;
    const overlapsY = top < keepClear.bottom && top + plate.height > keepClear.top;
    expect(overlapsX && overlapsY).toBe(false);
  });
});
