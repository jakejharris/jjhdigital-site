// 3D craps-table physics trajectories, shuffled-bag roll selection, and
// integer-snapped voxel corner-corruption keyframes for the 6-faced CSS die.
// Never calls Math.random(): the homepage mood deck owns Math.random().

export type BounceId =
  | 'high-toss'
  | 'rail-carom'
  | 'low-skim'
  | 'corner-pitch'
  | 'corkscrew-pop'
  | 'weighted-roll';

export type DieCorner = 'tl' | 'tr' | 'br' | 'bl';

export const DIE_CORNERS: readonly DieCorner[] = ['tl', 'tr', 'br', 'bl'] as const;

export type VoxelSpec = {
  index: number;
  size: number;
  tone: 'accent' | 'ink';
  keyframes: Keyframe[];
};

export type VoxelBurstSet = {
  corner: DieCorner;
  duration: number;
  voxels: VoxelSpec[];
};

// Verified Inter Latin glyphs so ASCII bursts never trigger font fallback or tofu jitter.
export const DIE_ASCII_GLYPHS = ['+', ':', '/', '×', '·', '-', '0', '1', '*'] as const;
export type DieAsciiGlyph = (typeof DIE_ASCII_GLYPHS)[number];
export type DieAsciiLayer = 'back' | 'front';

export type AsciiSpec = {
  index: number;
  layer: DieAsciiLayer;
  layerIndex: number;
  glyph: DieAsciiGlyph;
  tone: 'accent' | 'ink';
  keyframes: Keyframe[];
};

export type AsciiBurstSet = {
  corner: DieCorner;
  duration: number;
  chars: AsciiSpec[];
};

export type ShuffledBag<T> = {
  next: (avoid?: T) => T;
};

export type Uint32Source = () => number;

function createFallbackSource(seed = 0x6d2b79f5): Uint32Source {
  let state = seed >>> 0 || 0x6d2b79f5;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state >>> 0;
  };
}

function createCryptoSource(): Uint32Source {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    return () => {
      globalThis.crypto.getRandomValues(buf);
      return buf[0];
    };
  }
  return createFallbackSource();
}

function nextIndex(bound: number, nextUint32: Uint32Source): number {
  if (bound <= 1) return 0;
  const limit = Math.floor(0x1_0000_0000 / bound) * bound;
  for (let attempt = 0; attempt < 16; attempt++) {
    const sample = nextUint32() >>> 0;
    if (sample < limit) return sample % bound;
  }
  return (nextUint32() >>> 0) % bound;
}

export function createShuffledBag<T>(
  items: readonly T[],
  nextUint32: Uint32Source = createCryptoSource(),
): ShuffledBag<T> {
  if (items.length === 0) {
    throw new Error('createShuffledBag requires at least one item');
  }

  let queue: T[] = [];
  let last: T | undefined;

  const refill = (avoid?: T) => {
    const bag = [...items];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = nextIndex(i + 1, nextUint32);
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    const forbidden = avoid ?? last;
    if (forbidden !== undefined && bag.length > 1 && bag[0] === forbidden) {
      const swapIdx = 1 + nextIndex(bag.length - 1, nextUint32);
      [bag[0], bag[swapIdx]] = [bag[swapIdx], bag[0]];
    }
    queue = bag;
  };

  return {
    next(avoid?: T): T {
      const forbidden = avoid ?? last;
      if (queue.length === 0) {
        refill(forbidden);
      } else if (forbidden !== undefined && queue[0] === forbidden) {
        if (queue.length > 1) {
          const swapIdx = 1 + nextIndex(queue.length - 1, nextUint32);
          [queue[0], queue[swapIdx]] = [queue[swapIdx], queue[0]];
        } else if (items.length > 1) {
          refill(forbidden);
        }
      }
      const picked = queue.shift()!;
      last = picked;
      return picked;
    },
  };
}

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

export function restingCubeTransform(pips: number, halfSizePx = 18): string {
  const { rx, ry } = faceOrientation(pips);
  return `translate3d(0px, 0px, ${-halfSizePx}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(0deg)`;
}

export const ALL_BOUNCE_IDS: readonly BounceId[] = DIE_BOUNCE_PROFILES.map((profile) => profile.id);

export function createBounceBag(nextUint32?: Uint32Source): ShuffledBag<BounceId> {
  return createShuffledBag(ALL_BOUNCE_IDS, nextUint32);
}

export function createCornerBag(nextUint32?: Uint32Source): ShuffledBag<DieCorner> {
  return createShuffledBag(DIE_CORNERS, nextUint32);
}

const defaultBounceBag = createBounceBag();

// Draws the next bounce from a shuffled bag backed by crypto.getRandomValues
// (never Math.random()), guaranteeing every 6 rolls cover all 6 profiles and
// consecutive rolls never repeat.
export function selectBounceId(
  _rollIndex?: number,
  _fromPips?: number,
  _toPips?: number,
  lastId?: BounceId,
  bag: ShuffledBag<BounceId> = defaultBounceBag,
): BounceId {
  return bag.next(lastId);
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

function getBounceSpec(
  id: BounceId,
  fromPips: number,
  toPips: number,
): { duration: number; poses: Pose[] } {
  const start = faceOrientation(fromPips);
  const target = faceOrientation(toPips);
  const meta = DIE_BOUNCE_PROFILES.find((item) => item.id === id) ?? DIE_BOUNCE_PROFILES[0];

  switch (id) {
    case 'high-toss': {
      // Tall vertical pop, multi-axis tumble, crisp two-bounce decay.
      const endRx = target.rx + 360;
      const endRy = target.ry + 360;
      const endRz = 360;
      return {
        duration: meta.duration,
        poses: [
          { offset: 0, x: 0, y: 0, z: 0, rx: start.rx, ry: start.ry, rz: 0, easing: 'cubic-bezier(.2,.85,.32,1)' },
          { offset: 0.24, x: -3, y: -21, z: 12, rx: lerp(start.rx, endRx, 0.46), ry: lerp(start.ry, endRy, 0.42), rz: 155, easing: 'cubic-bezier(.55,.04,.82,.4)' },
          { offset: 0.50, x: 2, y: 0, z: 0, rx: lerp(start.rx, endRx, 0.78), ry: lerp(start.ry, endRy, 0.76), rz: 285, easing: 'cubic-bezier(.22,.82,.35,1)' },
          { offset: 0.67, x: -1.5, y: -9.5, z: 5, rx: lerp(start.rx, endRx, 0.90), ry: lerp(start.ry, endRy, 0.92), rz: 332, easing: 'cubic-bezier(.58,.05,.86,.45)' },
          { offset: 0.81, x: 0.8, y: 0, z: 0, rx: endRx + 14, ry: endRy - 10, rz: 354, easing: 'cubic-bezier(.24,.8,.38,1)' },
          { offset: 0.90, x: -0.4, y: -3, z: 1.5, rx: endRx - 5, ry: endRy + 4, rz: 363, easing: 'cubic-bezier(.5,.08,.8,.5)' },
          { offset: 1, x: 0, y: 0, z: 0, rx: endRx, ry: endRy, rz: endRz },
        ],
      };
    }

    case 'rail-carom': {
      // Snappy lateral flick into the right craps rail, brisk rebound across the pocket.
      const endRx = target.rx + 360;
      const endRy = target.ry - 360;
      const endRz = 0;
      return {
        duration: meta.duration,
        poses: [
          { offset: 0, x: 0, y: 0, z: 0, rx: start.rx, ry: start.ry, rz: 0, easing: 'cubic-bezier(.18,.75,.35,1)' },
          { offset: 0.26, x: 9.5, y: -9, z: 6, rx: start.rx + 150, ry: start.ry + 115, rz: 38, easing: 'cubic-bezier(.25,.9,.35,1)' },
          { offset: 0.34, x: 10.5, y: -5.5, z: 4, rx: start.rx + 195, ry: start.ry + 65, rz: 14, easing: 'cubic-bezier(.22,.8,.36,1)' },
          { offset: 0.54, x: -6.5, y: -8.5, z: 5, rx: lerp(start.rx, endRx, 0.72), ry: lerp(start.ry, endRy, 0.68), rz: -26, easing: 'cubic-bezier(.58,.06,.84,.42)' },
          { offset: 0.68, x: -3.2, y: 0, z: 0, rx: endRx - 22, ry: endRy + 32, rz: -12, easing: 'cubic-bezier(.22,.82,.38,1)' },
          { offset: 0.81, x: 1.8, y: -4.2, z: 2, rx: endRx + 9, ry: endRy - 12, rz: 6, easing: 'cubic-bezier(.52,.08,.82,.48)' },
          { offset: 0.91, x: -0.5, y: 0, z: 0, rx: endRx - 3, ry: endRy + 4, rz: -2, easing: 'ease-out' },
          { offset: 1, x: 0, y: 0, z: 0, rx: endRx, ry: endRy, rz: endRz },
        ],
      };
    }

    case 'low-skim': {
      // Fast low-arc craps skitter with three rapid diminishing micro-hops.
      const endRx = target.rx + 360;
      const endRy = target.ry + 720;
      const endRz = 0;
      return {
        duration: meta.duration,
        poses: [
          { offset: 0, x: 0, y: 0, z: 0, rx: start.rx, ry: start.ry, rz: 0, easing: 'cubic-bezier(.2,.82,.35,1)' },
          { offset: 0.16, x: -7.5, y: -8.5, z: 4, rx: lerp(start.rx, endRx, 0.34), ry: lerp(start.ry, endRy, 0.32), rz: -18, easing: 'cubic-bezier(.58,.05,.86,.45)' },
          { offset: 0.32, x: -4.5, y: 0, z: 0, rx: lerp(start.rx, endRx, 0.56), ry: lerp(start.ry, endRy, 0.55), rz: -10, easing: 'cubic-bezier(.22,.82,.36,1)' },
          { offset: 0.46, x: 5.5, y: -6, z: 3, rx: lerp(start.rx, endRx, 0.74), ry: lerp(start.ry, endRy, 0.76), rz: 14, easing: 'cubic-bezier(.58,.05,.86,.45)' },
          { offset: 0.60, x: 3.2, y: 0, z: 0, rx: lerp(start.rx, endRx, 0.88), ry: lerp(start.ry, endRy, 0.90), rz: 6, easing: 'cubic-bezier(.22,.82,.36,1)' },
          { offset: 0.73, x: -2.2, y: -3.5, z: 1.5, rx: endRx - 12, ry: endRy - 18, rz: -5, easing: 'cubic-bezier(.55,.05,.85,.45)' },
          { offset: 0.85, x: -0.8, y: 0, z: 0, rx: endRx + 5, ry: endRy + 6, rz: 2, easing: 'cubic-bezier(.25,.8,.4,1)' },
          { offset: 0.93, x: 0.4, y: -1.4, z: 0.5, rx: endRx - 2, ry: endRy - 2, rz: -1, easing: 'ease-out' },
          { offset: 1, x: 0, y: 0, z: 0, rx: endRx, ry: endRy, rz: endRz },
        ],
      };
    }

    case 'corner-pitch': {
      // Pitches onto a sharp corner vertex, kicks eccentrically sideways, then drops flat.
      const endRx = target.rx - 360;
      const endRy = target.ry + 360;
      const endRz = -360;
      return {
        duration: meta.duration,
        poses: [
          { offset: 0, x: 0, y: 0, z: 0, rx: start.rx, ry: start.ry, rz: 0, easing: 'cubic-bezier(.22,.84,.34,1)' },
          { offset: 0.22, x: -4, y: -16, z: 8, rx: lerp(start.rx, endRx, 0.35), ry: lerp(start.ry, endRy, 0.35), rz: -135, easing: 'cubic-bezier(.6,.04,.85,.38)' },
          { offset: 0.42, x: -1.5, y: -1.5, z: 0.5, rx: endRx + 48, ry: endRy - 42, rz: -228, easing: 'cubic-bezier(.2,.9,.34,1)' },
          { offset: 0.60, x: 6.5, y: -11.5, z: 6, rx: endRx + 16, ry: endRy + 28, rz: -315, easing: 'cubic-bezier(.58,.06,.84,.42)' },
          { offset: 0.76, x: 2.5, y: 0, z: 0, rx: endRx - 24, ry: endRy + 12, rz: -348, easing: 'cubic-bezier(.24,.82,.38,1)' },
          { offset: 0.88, x: -0.8, y: -3.2, z: 1.5, rx: endRx + 7, ry: endRy - 5, rz: -364, easing: 'ease-out' },
          { offset: 1, x: 0, y: 0, z: 0, rx: endRx, ry: endRy, rz: endRz },
        ],
      };
    }

    case 'corkscrew-pop': {
      // Tight vertical helicopter spin straight up, mid-air snap-flip, heavy decisive drop.
      const endRx = target.rx + 360;
      const endRy = target.ry + 720;
      const endRz = 360;
      return {
        duration: meta.duration,
        poses: [
          { offset: 0, x: 0, y: 0, z: 0, rx: start.rx, ry: start.ry, rz: 0, easing: 'cubic-bezier(.16,.88,.28,1)' },
          { offset: 0.26, x: 1, y: -19, z: 11, rx: start.rx + 75, ry: lerp(start.ry, endRy, 0.45), rz: 190, easing: 'cubic-bezier(.42,.08,.58,.92)' },
          { offset: 0.45, x: -1, y: -18, z: 12, rx: lerp(start.rx, endRx, 0.76), ry: lerp(start.ry, endRy, 0.80), rz: 310, easing: 'cubic-bezier(.66,.02,.88,.36)' },
          { offset: 0.68, x: 0, y: 0, z: 0, rx: endRx + 16, ry: endRy - 12, rz: 352, easing: 'cubic-bezier(.2,.84,.36,1)' },
          { offset: 0.80, x: 0.6, y: -4.8, z: 2, rx: endRx - 8, ry: endRy + 6, rz: 365, easing: 'cubic-bezier(.55,.06,.85,.46)' },
          { offset: 0.90, x: -0.3, y: 0, z: 0, rx: endRx + 3, ry: endRy - 2, rz: 358, easing: 'ease-out' },
          { offset: 0.95, x: 0, y: -1.2, z: 0.5, rx: endRx - 1, ry: endRy + 1, rz: 360.5, easing: 'ease-out' },
          { offset: 1, x: 0, y: 0, z: 0, rx: endRx, ry: endRy, rz: endRz },
        ],
      };
    }

    case 'weighted-roll': {
      // Heavy edge-over-edge forward tumble with a suspenseful last-beat tip onto target face.
      const endRx = target.rx + 720;
      const endRy = target.ry + 360;
      const endRz = 0;
      return {
        duration: meta.duration,
        poses: [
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
        ],
      };
    }
  }
}

function sampleBounceXY(poses: readonly Pose[], offset: number): { x: number; y: number } {
  if (offset <= 0 || poses.length === 0) return { x: 0, y: 0 };
  if (offset >= 1) return { x: 0, y: 0 };
  for (let i = 1; i < poses.length; i++) {
    const prev = poses[i - 1];
    const next = poses[i];
    if (offset <= next.offset) {
      const span = next.offset - prev.offset || 1;
      const t = (offset - prev.offset) / span;
      return { x: lerp(prev.x, next.x, t), y: lerp(prev.y, next.y, t) };
    }
  }
  return { x: 0, y: 0 };
}

export function buildBounceKeyframes(
  id: BounceId,
  fromPips: number,
  toPips: number,
  halfSizePx = 18,
): BounceKeyframeSet {
  const { duration, poses } = getBounceSpec(id, fromPips, toPips);
  return buildKeyframeSet(id, duration, poses, halfSizePx);
}

type VoxelSeed = {
  size: number;
  tone: 'accent' | 'ink';
  home: readonly [number, number];
  burst: readonly [number, number];
  jitter: readonly [number, number];
  bounce: readonly [number, number];
  pull: readonly [number, number];
  stagger: number;
};

// 8 crisp square corner voxels (2px-4px at 22px scale) with accent-colored
// leading decode heads and ink fracture shards.
const VOXEL_SEEDS: readonly VoxelSeed[] = [
  { size: 4, tone: 'accent', home: [0, 0], burst: [8, 7], jitter: [9, 5], bounce: [6, 8], pull: [2, 2], stagger: 0 },
  { size: 3, tone: 'ink', home: [-2, 0], burst: [5, 3], jitter: [6, 4], bounce: [4, 2], pull: [1, 1], stagger: 0.015 },
  { size: 3, tone: 'accent', home: [-4, 0], burst: [9, 1], jitter: [7, 2], bounce: [8, 0], pull: [2, 0], stagger: 0.01 },
  { size: 3, tone: 'ink', home: [0, -3], burst: [2, 7], jitter: [3, 6], bounce: [1, 5], pull: [0, 2], stagger: 0.02 },
  { size: 2, tone: 'ink', home: [-2, -2], burst: [6, 9], jitter: [8, 8], bounce: [5, 6], pull: [2, 2], stagger: 0.025 },
  { size: 2, tone: 'accent', home: [-1, -4], burst: [-1, 8], jitter: [0, 6], bounce: [-1, 7], pull: [0, 2], stagger: 0.015 },
  { size: 2, tone: 'ink', home: [-6, -1], burst: [7, -2], jitter: [5, -1], bounce: [4, -2], pull: [1, 0], stagger: 0.03 },
  { size: 4, tone: 'ink', home: [0, -1], burst: [4, 4], jitter: [3, 5], bounce: [3, 3], pull: [1, 1], stagger: 0.005 },
] as const;

export const DIE_VOXEL_COUNT = VOXEL_SEEDS.length;

function cornerSigns(corner: DieCorner): { sx: -1 | 1; sy: -1 | 1 } {
  switch (corner) {
    case 'tl':
      return { sx: -1, sy: -1 };
    case 'tr':
      return { sx: 1, sy: -1 };
    case 'br':
      return { sx: 1, sy: 1 };
    case 'bl':
      return { sx: -1, sy: 1 };
  }
}

export function buildVoxelBurstKeyframes(
  corner: DieCorner,
  sizePx = 36,
  bounceDuration = 740,
  bounceId?: BounceId,
): VoxelBurstSet {
  const { sx, sy } = cornerSigns(corner);
  const scale = sizePx / 22;
  const bouncePoses = bounceId ? getBounceSpec(bounceId, 1, 2).poses : null;
  // Finish slightly before the cube settles so voxels snap back in as the die
  // lands flat and zero animations linger past cube settlement.
  const duration = Math.max(360, Math.round(bounceDuration * 0.96));

  const voxels: VoxelSpec[] = VOXEL_SEEDS.map((seed, index) => {
    const pxSize = Math.max(2, Math.round(seed.size * scale));
    const anchorX = sx < 0 ? 0 : sizePx - pxSize;
    const anchorY = sy < 0 ? 0 : sizePx - pxSize;
    const pos = ([dx, dy]: readonly [number, number], offset: number, trackWeight = 0.85): string => {
      const track = bouncePoses ? sampleBounceXY(bouncePoses, offset) : { x: 0, y: 0 };
      const x = Math.round(anchorX + track.x * trackWeight + sx * dx * scale);
      const y = Math.round(anchorY + track.y * trackWeight + sy * dy * scale);
      return `translate3d(${x}px, ${y}px, 0px)`;
    };

    const t0 = seed.stagger;
    const midOpacity = seed.tone === 'accent' ? 1 : 0.45;
    const o1 = Number((0.03 + t0).toFixed(3));
    const o2 = Number((0.17 + t0).toFixed(3));
    const o3 = Number((0.36 + t0).toFixed(3));
    const o4 = Number((0.52 + t0).toFixed(3));
    const o5 = Number((0.74 + t0).toFixed(3));
    const o6 = Number((0.89 + t0).toFixed(3));

    const keyframes: Keyframe[] = [
      { offset: 0, transform: pos(seed.home, 0, 0), opacity: 0, easing: 'steps(1, end)' },
      { offset: o1, transform: pos(seed.home, o1, 0.7), opacity: 1, easing: 'steps(1, end)' },
      { offset: o2, transform: pos(seed.burst, o2, 0.85), opacity: 1, easing: 'steps(1, end)' },
      { offset: o3, transform: pos(seed.jitter, o3, 0.85), opacity: midOpacity, easing: 'steps(1, end)' },
      { offset: o4, transform: pos(seed.bounce, o4, 0.85), opacity: 1, easing: 'steps(1, end)' },
      { offset: o5, transform: pos(seed.pull, o5, 0.65), opacity: 0.9, easing: 'steps(1, end)' },
      { offset: o6, transform: pos(seed.home, o6, 0.2), opacity: 0.7, easing: 'steps(1, end)' },
      { offset: 1, transform: pos(seed.home, 1, 0), opacity: 0 },
    ];

    return {
      index,
      size: pxSize,
      tone: seed.tone,
      keyframes,
    };
  });

  return { corner, duration, voxels };
}

type AsciiSeed = {
  layer: DieAsciiLayer;
  layerIndex: number;
  tone: 'accent' | 'ink';
  home: readonly [number, number];
  burst: readonly [number, number];
  jitter: readonly [number, number];
  bounce: readonly [number, number];
  pull: readonly [number, number];
  stagger: number;
  trackWeight: number;
  peakOpacity: number;
};

// 6 minimal architectural ASCII bursts: 3 behind the cube (z-index 0) and
// 3 on top of the cube (z-index 3) fanning slightly further out than the voxels.
const ASCII_SEEDS: readonly AsciiSeed[] = [
  // Back layer: one peeks directly from behind the cube edge while two trail further out with parallax lag.
  { layer: 'back', layerIndex: 0, tone: 'ink', home: [-3, -2], burst: [4, 2], jitter: [6, 4], bounce: [3, 3], pull: [0, 0], stagger: 0.01, trackWeight: 0.72, peakOpacity: 0.88 },
  { layer: 'back', layerIndex: 1, tone: 'accent', home: [-2, 1], burst: [7, 14], jitter: [9, 12], bounce: [6, 10], pull: [2, 3], stagger: 0.02, trackWeight: 0.72, peakOpacity: 0.86 },
  { layer: 'back', layerIndex: 2, tone: 'ink', home: [1, -2], burst: [14, 11], jitter: [12, 13], bounce: [9, 9], pull: [2, 2], stagger: 0.03, trackWeight: 0.72, peakOpacity: 0.82 },
  // Front layer: one pops cleanly ON TOP of the cube corner/face while two whip outward past the voxels.
  { layer: 'front', layerIndex: 0, tone: 'accent', home: [-7, -5], burst: [-4, 4], jitter: [-2, 6], bounce: [-3, 3], pull: [-4, -2], stagger: 0, trackWeight: 0.94, peakOpacity: 1 },
  { layer: 'front', layerIndex: 1, tone: 'ink', home: [-5, -1], burst: [15, 3], jitter: [13, 5], bounce: [11, 2], pull: [3, 0], stagger: 0.015, trackWeight: 0.92, peakOpacity: 1 },
  { layer: 'front', layerIndex: 2, tone: 'accent', home: [-2, -5], burst: [3, 15], jitter: [5, 13], bounce: [2, 11], pull: [0, 3], stagger: 0.025, trackWeight: 0.92, peakOpacity: 1 },
] as const;

export const DIE_ASCII_BACK_COUNT = ASCII_SEEDS.filter((seed) => seed.layer === 'back').length;
export const DIE_ASCII_FRONT_COUNT = ASCII_SEEDS.filter((seed) => seed.layer === 'front').length;
export const DIE_ASCII_COUNT = ASCII_SEEDS.length;

function deterministicGlyph(
  corner: DieCorner,
  bounceId: BounceId | undefined,
  rollIndex: number,
  slotIndex: number,
): DieAsciiGlyph {
  const cornerIdx = DIE_CORNERS.indexOf(corner);
  const bounceIdx = bounceId ? Math.max(0, ALL_BOUNCE_IDS.indexOf(bounceId)) : 0;
  const seed = Math.abs(rollIndex * 11 + cornerIdx * 7 + bounceIdx * 13 + 3);
  // Step by 5 (coprime with 9) so all 6 slots pick distinct Inter glyphs per roll.
  const idx = (seed + slotIndex * 5) % DIE_ASCII_GLYPHS.length;
  return DIE_ASCII_GLYPHS[idx];
}

export function buildAsciiBurstKeyframes(
  corner: DieCorner,
  sizePx = 36,
  bounceDuration = 740,
  bounceId?: BounceId,
  rollIndex = 1,
): AsciiBurstSet {
  const { sx, sy } = cornerSigns(corner);
  const scale = sizePx / 22;
  const charBox = Math.max(6, Math.round(sizePx * 0.28));
  const bouncePoses = bounceId ? getBounceSpec(bounceId, 1, 2).poses : null;
  const duration = Math.max(360, Math.round(bounceDuration * 0.94));

  const chars: AsciiSpec[] = ASCII_SEEDS.map((seed, index) => {
    const anchorX = sx < 0 ? 0 : sizePx - charBox;
    const anchorY = sy < 0 ? 0 : sizePx - charBox;
    const pos = ([dx, dy]: readonly [number, number], offset: number, weight = seed.trackWeight): string => {
      const track = bouncePoses ? sampleBounceXY(bouncePoses, offset) : { x: 0, y: 0 };
      const x = Math.round(anchorX + track.x * weight + sx * dx * scale);
      const y = Math.round(anchorY + track.y * weight + sy * dy * scale);
      return `translate3d(${x}px, ${y}px, 0px)`;
    };

    const t0 = seed.stagger;
    const peak = seed.peakOpacity;
    const midOpacity = Number((peak * (seed.tone === 'accent' ? 0.92 : 0.6)).toFixed(2));
    const o1 = Number((0.04 + t0).toFixed(3));
    const o2 = Number((0.19 + t0).toFixed(3));
    const o3 = Number((0.39 + t0).toFixed(3));
    const o4 = Number((0.56 + t0).toFixed(3));
    const o5 = Number((0.76 + t0).toFixed(3));
    const o6 = Number((0.90 + t0).toFixed(3));

    const keyframes: Keyframe[] = [
      { offset: 0, transform: pos(seed.home, 0, 0), opacity: 0, easing: 'steps(1, end)' },
      { offset: o1, transform: pos(seed.home, o1, seed.trackWeight * 0.8), opacity: peak, easing: 'steps(1, end)' },
      { offset: o2, transform: pos(seed.burst, o2), opacity: peak, easing: 'steps(1, end)' },
      { offset: o3, transform: pos(seed.jitter, o3), opacity: midOpacity, easing: 'steps(1, end)' },
      { offset: o4, transform: pos(seed.bounce, o4), opacity: peak, easing: 'steps(1, end)' },
      { offset: o5, transform: pos(seed.pull, o5, seed.trackWeight * 0.65), opacity: Number((peak * 0.72).toFixed(2)), easing: 'steps(1, end)' },
      { offset: o6, transform: pos(seed.home, o6, 0.2), opacity: Number((peak * 0.45).toFixed(2)), easing: 'steps(1, end)' },
      { offset: 1, transform: pos(seed.home, 1, 0), opacity: 0 },
    ];

    return {
      index,
      layer: seed.layer,
      layerIndex: seed.layerIndex,
      glyph: deterministicGlyph(corner, bounceId, rollIndex, index),
      tone: seed.tone,
      keyframes,
    };
  });

  return { corner, duration, chars };
}
