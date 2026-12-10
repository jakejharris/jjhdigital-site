// Pure deterministic 3D craps-table physics trajectories for the 6-faced CSS die.
// No Math.random() calls: the homepage mood deck owns Math.random().

export type BounceId =
  | 'high-toss'
  | 'rail-carom'
  | 'low-skim'
  | 'corner-pitch'
  | 'corkscrew-pop'
  | 'weighted-roll';

export type BounceProfileMeta = {
  id: BounceId;
  name: string;
  shortName: string;
  duration: number;
  summary: string;
};

export type FaceAngles = {
  rx: number;
  ry: number;
};

export type BounceKeyframeSet = {
  id: BounceId;
  duration: number;
  cubeKeyframes: Keyframe[];
  shadowKeyframes: Keyframe[];
};

export const DIE_BOUNCE_PROFILES: readonly BounceProfileMeta[] = [
  {
    id: 'high-toss',
    name: 'High Toss & Double-Hop',
    shortName: 'High Toss',
    duration: 760,
    summary: 'Tall vertical pop, multi-axis tumble, crisp two-bounce decay.',
  },
  {
    id: 'rail-carom',
    name: 'Rail Carom',
    shortName: 'Rail Carom',
    duration: 720,
    summary: 'Snappy right-edge craps-wall rebound back into pocket with spin settle.',
  },
  {
    id: 'low-skim',
    name: 'Low Table Skim',
    shortName: 'Low Skim',
    duration: 660,
    summary: 'Brisk low-arc skitter with three rapid diminishing micro-hops.',
  },
  {
    id: 'corner-pitch',
    name: 'Corner-Edge Pitch',
    shortName: 'Corner Pitch',
    duration: 780,
    summary: 'Pitches onto a corner vertex, eccentric hop, clean face drop.',
  },
  {
    id: 'corkscrew-pop',
    name: 'Corkscrew Pop',
    shortName: 'Corkscrew',
    duration: 740,
    summary: 'Tight vertical helicopter spin, mid-air flip, heavy drop and micro-settle.',
  },
  {
    id: 'weighted-roll',
    name: 'Weighted Table Roll',
    shortName: 'Table Roll',
    duration: 820,
    summary: 'Heavy forward edge-over-edge tumble with a suspenseful last-beat tip.',
  },
] as const;

// Standard casino die layout where opposite faces sum to 7.
// Face 7 (No. 217 Gold Foil) replaces Face 1 on the front plane.
export function faceOrientation(pips: number): FaceAngles {
  switch (pips) {
    case 2:
      return { rx: 0, ry: -90 };
    case 3:
      return { rx: -90, ry: 0 };
    case 4:
      return { rx: 90, ry: 0 };
    case 5:
      return { rx: 0, ry: 90 };
    case 6:
      return { rx: 0, ry: 180 };
    case 1:
    case 7:
    default:
      return { rx: 0, ry: 0 };
  }
}

export function restingCubeTransform(pips: number, halfSizePx = 11): string {
  const { rx, ry } = faceOrientation(pips);
  return `translate3d(0px, 0px, ${-halfSizePx}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(0deg)`;
}

// Walks all 6 distinct craps-table bounces in a varied order without touching
// Math.random() and guarantees consecutive rolls never repeat.
const CYCLE_ORDER: readonly BounceId[] = [
  'high-toss',
  'rail-carom',
  'corner-pitch',
  'low-skim',
  'corkscrew-pop',
  'weighted-roll',
];

export function selectBounceId(
  rollIndex: number,
  fromPips: number,
  toPips: number,
  lastId?: BounceId,
): BounceId {
  const cycle = Math.floor(Math.max(0, rollIndex - 1) / CYCLE_ORDER.length);
  const slot = Math.abs(rollIndex - 1) % CYCLE_ORDER.length;
  const shift = (cycle * 2 + (cycle > 0 ? (fromPips + toPips) : 0)) % CYCLE_ORDER.length;
  let candidate = CYCLE_ORDER[(slot + shift) % CYCLE_ORDER.length];
  if (candidate === lastId) {
    const nextIdx = (CYCLE_ORDER.indexOf(candidate) + 1) % CYCLE_ORDER.length;
    candidate = CYCLE_ORDER[nextIdx];
  }
  return candidate;
}

type Pose = {
  offset: number;
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  easing?: string;
};

function buildKeyframeSet(
  id: BounceId,
  duration: number,
  poses: Pose[],
  halfSizePx: number,
): BounceKeyframeSet {
  const cubeKeyframes: Keyframe[] = [];
  const shadowKeyframes: Keyframe[] = [];

  for (const pose of poses) {
    const cubeFrame: Keyframe = {
      offset: pose.offset,
      transform: `translate3d(${pose.x.toFixed(1)}px, ${pose.y.toFixed(1)}px, ${(pose.z - halfSizePx).toFixed(1)}px) rotateX(${pose.rx.toFixed(1)}deg) rotateY(${pose.ry.toFixed(1)}deg) rotateZ(${pose.rz.toFixed(1)}deg)`,
    };
    if (pose.easing) cubeFrame.easing = pose.easing;
    cubeKeyframes.push(cubeFrame);

    // Contact shadow tracks lateral x, shrinks and softens with altitude (-y and +z).
    const altitude = Math.max(0, -pose.y) + Math.max(0, pose.z) * 0.4;
    const norm = Math.min(1, altitude / 24);
    const scaleX = 1.04 - norm * 0.48;
    const scaleY = 1.02 - norm * 0.44;
    const opacity = 0.34 - norm * 0.24;
    const shadowFrame: Keyframe = {
      offset: pose.offset,
      transform: `translate3d(${(pose.x * 0.92).toFixed(1)}px, 0px, 0px) scale(${scaleX.toFixed(2)}, ${scaleY.toFixed(2)})`,
      opacity: Number(opacity.toFixed(2)),
    };
    if (pose.easing) shadowFrame.easing = pose.easing;
    shadowKeyframes.push(shadowFrame);
  }

  return { id, duration, cubeKeyframes, shadowKeyframes };
}

// Helper to interpolate between start and end rotations smoothly while adding
// crisp per-bounce angular accents.
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function buildBounceKeyframes(
  id: BounceId,
  fromPips: number,
  toPips: number,
  halfSizePx = 11,
): BounceKeyframeSet {
  const start = faceOrientation(fromPips);
  const target = faceOrientation(toPips);
  const meta = DIE_BOUNCE_PROFILES.find((item) => item.id === id) ?? DIE_BOUNCE_PROFILES[0];

  switch (id) {
    case 'high-toss': {
      // Tall vertical pop, multi-axis tumble, crisp two-bounce decay.
      const endRx = target.rx + 360;
      const endRy = target.ry + 360;
      const endRz = 360;
      const poses: Pose[] = [
        { offset: 0, x: 0, y: 0, z: 0, rx: start.rx, ry: start.ry, rz: 0, easing: 'cubic-bezier(.2,.85,.32,1)' },
        { offset: 0.24, x: -3, y: -21, z: 12, rx: lerp(start.rx, endRx, 0.46), ry: lerp(start.ry, endRy, 0.42), rz: 155, easing: 'cubic-bezier(.55,.04,.82,.4)' },
        { offset: 0.50, x: 2, y: 0, z: 0, rx: lerp(start.rx, endRx, 0.78), ry: lerp(start.ry, endRy, 0.76), rz: 285, easing: 'cubic-bezier(.22,.82,.35,1)' },
        { offset: 0.67, x: -1.5, y: -9.5, z: 5, rx: lerp(start.rx, endRx, 0.90), ry: lerp(start.ry, endRy, 0.92), rz: 332, easing: 'cubic-bezier(.58,.05,.86,.45)' },
        { offset: 0.81, x: 0.8, y: 0, z: 0, rx: endRx + 14, ry: endRy - 10, rz: 354, easing: 'cubic-bezier(.24,.8,.38,1)' },
        { offset: 0.90, x: -0.4, y: -3, z: 1.5, rx: endRx - 5, ry: endRy + 4, rz: 363, easing: 'cubic-bezier(.5,.08,.8,.5)' },
        { offset: 1, x: 0, y: 0, z: 0, rx: endRx, ry: endRy, rz: endRz },
      ];
      return buildKeyframeSet(id, meta.duration, poses, halfSizePx);
    }

    case 'rail-carom': {
      // Snappy lateral flick into the right craps rail, brisk rebound across the pocket.
      const endRx = target.rx + 360;
      const endRy = target.ry - 360;
      const endRz = 0;
      const poses: Pose[] = [
        { offset: 0, x: 0, y: 0, z: 0, rx: start.rx, ry: start.ry, rz: 0, easing: 'cubic-bezier(.18,.75,.35,1)' },
        { offset: 0.26, x: 9.5, y: -9, z: 6, rx: start.rx + 150, ry: start.ry + 115, rz: 38, easing: 'cubic-bezier(.25,.9,.35,1)' },
        { offset: 0.34, x: 10.5, y: -5.5, z: 4, rx: start.rx + 195, ry: start.ry + 65, rz: 14, easing: 'cubic-bezier(.22,.8,.36,1)' },
        { offset: 0.54, x: -6.5, y: -8.5, z: 5, rx: lerp(start.rx, endRx, 0.72), ry: lerp(start.ry, endRy, 0.68), rz: -26, easing: 'cubic-bezier(.58,.06,.84,.42)' },
        { offset: 0.68, x: -3.2, y: 0, z: 0, rx: endRx - 22, ry: endRy + 32, rz: -12, easing: 'cubic-bezier(.22,.82,.38,1)' },
        { offset: 0.81, x: 1.8, y: -4.2, z: 2, rx: endRx + 9, ry: endRy - 12, rz: 6, easing: 'cubic-bezier(.52,.08,.82,.48)' },
        { offset: 0.91, x: -0.5, y: 0, z: 0, rx: endRx - 3, ry: endRy + 4, rz: -2, easing: 'ease-out' },
        { offset: 1, x: 0, y: 0, z: 0, rx: endRx, ry: endRy, rz: endRz },
      ];
      return buildKeyframeSet(id, meta.duration, poses, halfSizePx);
    }

    case 'low-skim': {
      // Fast low-arc craps skitter with three rapid diminishing micro-hops.
      const endRx = target.rx + 360;
      const endRy = target.ry + 720;
      const endRz = 0;
      const poses: Pose[] = [
        { offset: 0, x: 0, y: 0, z: 0, rx: start.rx, ry: start.ry, rz: 0, easing: 'cubic-bezier(.2,.82,.35,1)' },
        { offset: 0.16, x: -7.5, y: -8.5, z: 4, rx: lerp(start.rx, endRx, 0.34), ry: lerp(start.ry, endRy, 0.32), rz: -18, easing: 'cubic-bezier(.58,.05,.86,.45)' },
        { offset: 0.32, x: -4.5, y: 0, z: 0, rx: lerp(start.rx, endRx, 0.56), ry: lerp(start.ry, endRy, 0.55), rz: -10, easing: 'cubic-bezier(.22,.82,.36,1)' },
        { offset: 0.46, x: 5.5, y: -6, z: 3, rx: lerp(start.rx, endRx, 0.74), ry: lerp(start.ry, endRy, 0.76), rz: 14, easing: 'cubic-bezier(.58,.05,.86,.45)' },
        { offset: 0.60, x: 3.2, y: 0, z: 0, rx: lerp(start.rx, endRx, 0.88), ry: lerp(start.ry, endRy, 0.90), rz: 6, easing: 'cubic-bezier(.22,.82,.36,1)' },
        { offset: 0.73, x: -2.2, y: -3.5, z: 1.5, rx: endRx - 12, ry: endRy - 18, rz: -5, easing: 'cubic-bezier(.55,.05,.85,.45)' },
        { offset: 0.85, x: -0.8, y: 0, z: 0, rx: endRx + 5, ry: endRy + 6, rz: 2, easing: 'cubic-bezier(.25,.8,.4,1)' },
        { offset: 0.93, x: 0.4, y: -1.4, z: 0.5, rx: endRx - 2, ry: endRy - 2, rz: -1, easing: 'ease-out' },
        { offset: 1, x: 0, y: 0, z: 0, rx: endRx, ry: endRy, rz: endRz },
      ];
      return buildKeyframeSet(id, meta.duration, poses, halfSizePx);
    }

    case 'corner-pitch': {
      // Pitches onto a sharp corner vertex, kicks eccentrically sideways, then drops flat.
      const endRx = target.rx - 360;
      const endRy = target.ry + 360;
      const endRz = -360;
      const poses: Pose[] = [
        { offset: 0, x: 0, y: 0, z: 0, rx: start.rx, ry: start.ry, rz: 0, easing: 'cubic-bezier(.22,.84,.34,1)' },
        { offset: 0.22, x: -4, y: -16, z: 8, rx: lerp(start.rx, endRx, 0.35), ry: lerp(start.ry, endRy, 0.35), rz: -135, easing: 'cubic-bezier(.6,.04,.85,.38)' },
        { offset: 0.42, x: -1.5, y: -1.5, z: 0.5, rx: endRx + 48, ry: endRy - 42, rz: -228, easing: 'cubic-bezier(.2,.9,.34,1)' },
        { offset: 0.60, x: 6.5, y: -11.5, z: 6, rx: endRx + 16, ry: endRy + 28, rz: -315, easing: 'cubic-bezier(.58,.06,.84,.42)' },
        { offset: 0.76, x: 2.5, y: 0, z: 0, rx: endRx - 24, ry: endRy + 12, rz: -348, easing: 'cubic-bezier(.24,.82,.38,1)' },
        { offset: 0.88, x: -0.8, y: -3.2, z: 1.5, rx: endRx + 7, ry: endRy - 5, rz: -364, easing: 'ease-out' },
        { offset: 1, x: 0, y: 0, z: 0, rx: endRx, ry: endRy, rz: endRz },
      ];
      return buildKeyframeSet(id, meta.duration, poses, halfSizePx);
    }

    case 'corkscrew-pop': {
      // Tight vertical helicopter spin straight up, mid-air snap-flip, heavy decisive drop.
      const endRx = target.rx + 360;
      const endRy = target.ry + 720;
      const endRz = 360;
      const poses: Pose[] = [
        { offset: 0, x: 0, y: 0, z: 0, rx: start.rx, ry: start.ry, rz: 0, easing: 'cubic-bezier(.16,.88,.28,1)' },
        { offset: 0.26, x: 1, y: -19, z: 11, rx: start.rx + 75, ry: lerp(start.ry, endRy, 0.45), rz: 190, easing: 'cubic-bezier(.42,.08,.58,.92)' },
        { offset: 0.45, x: -1, y: -18, z: 12, rx: lerp(start.rx, endRx, 0.76), ry: lerp(start.ry, endRy, 0.80), rz: 310, easing: 'cubic-bezier(.66,.02,.88,.36)' },
        { offset: 0.68, x: 0, y: 0, z: 0, rx: endRx + 16, ry: endRy - 12, rz: 352, easing: 'cubic-bezier(.2,.84,.36,1)' },
        { offset: 0.80, x: 0.6, y: -4.8, z: 2, rx: endRx - 8, ry: endRy + 6, rz: 365, easing: 'cubic-bezier(.55,.06,.85,.46)' },
        { offset: 0.90, x: -0.3, y: 0, z: 0, rx: endRx + 3, ry: endRy - 2, rz: 358, easing: 'ease-out' },
        { offset: 0.95, x: 0, y: -1.2, z: 0.5, rx: endRx - 1, ry: endRy + 1, rz: 360.5, easing: 'ease-out' },
        { offset: 1, x: 0, y: 0, z: 0, rx: endRx, ry: endRy, rz: endRz },
      ];
      return buildKeyframeSet(id, meta.duration, poses, halfSizePx);
    }

    case 'weighted-roll': {
      // Heavy edge-over-edge forward tumble with a suspenseful last-beat tip onto target face.
      const endRx = target.rx + 720;
      const endRy = target.ry + 360;
      const endRz = 0;
      const poses: Pose[] = [
        { offset: 0, x: 0, y: 0, z: 0, rx: start.rx, ry: start.ry, rz: 0, easing: 'cubic-bezier(.26,.78,.4,1)' },
        { offset: 0.14, x: -4.5, y: -5.5, z: 3, rx: start.rx + 120, ry: start.ry + 60, rz: -12, easing: 'cubic-bezier(.55,.08,.82,.45)' },
        { offset: 0.28, x: -2, y: 0, z: 0, rx: start.rx + 265, ry: start.ry + 145, rz: -4, easing: 'cubic-bezier(.24,.8,.38,1)' },
        { offset: 0.44, x: 3.5, y: -7.5, z: 4, rx: lerp(start.rx, endRx, 0.62), ry: lerp(start.ry, endRy, 0.68), rz: 10, easing: 'cubic-bezier(.56,.06,.84,.44)' },
        { offset: 0.58, x: 2, y: 0, z: 0, rx: endRx - 98, ry: endRy - 42, rz: 5, easing: 'cubic-bezier(.2,.78,.36,1)' },
        // Suspenseful edge hang before tipping onto the final face.
        { offset: 0.75, x: 0.8, y: -2.8, z: 1.5, rx: endRx - 40, ry: endRy - 14, rz: 3, easing: 'cubic-bezier(.45,.05,.65,.3)' },
        { offset: 0.84, x: 0.4, y: -2.2, z: 1, rx: endRx - 34, ry: endRy - 10, rz: 2, easing: 'cubic-bezier(.72,.02,.9,.35)' },
        { offset: 0.93, x: 0, y: 0, z: 0, rx: endRx + 6, ry: endRy + 3, rz: -1, easing: 'ease-out' },
        { offset: 1, x: 0, y: 0, z: 0, rx: endRx, ry: endRy, rz: endRz },
      ];
      return buildKeyframeSet(id, meta.duration, poses, halfSizePx);
    }
  }
}
