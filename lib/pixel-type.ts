// Pure math for re-setting type as pixels: sample a glyph into grid cells,
// pair the cells of one face with the cells of the next, and place every
// pixel at a moment of the move. The browser code draws what this computes.

export type Cell = { x: number; y: number; size: number };
export type Velocity = { vx: number; vy: number };
export type Particle = {
  from: Cell;
  to: Cell;
  // Which letter of the name the pixel belongs to, in reading order.
  glyph: number;
  delay: number;
  duration: number;
  // Letters hop as one piece while their pixels rearrange, and swell a
  // little from their own middle, so each letter stays a letter in flight.
  hop: number;
  swell: number;
  angle: number;
  // Initial velocity in px/ms carried over when a tap interrupts a live morph.
  vx?: number;
  vy?: number;
};

export type MorphOptions = {
  // Consecutive rapid taps; tightens tempo so every letter stays fluid.
  streak?: number;
  // Horizontal press position in canvas CSS pixels for rapid-tap ripples.
  originX?: number;
  // Live pixel velocities grouped by glyph from an interrupted morph.
  velocities?: Velocity[][];
  // Set true when target cells are already sorted in Hilbert curve order.
  toOrdered?: boolean;
  // Set true when source cells are already sorted in Hilbert curve order.
  fromOrdered?: boolean;
};

// Reads the alpha channel of an RGBA region whose top-left corner sits at
// (left, top) on the canvas. The grid is anchored to the canvas origin, so
// pixels of one size line up across every letter.
export function sampleCells(
  rgba: ArrayLike<number>,
  width: number,
  height: number,
  left: number,
  top: number,
  cell: number,
  threshold = 0.3,
): Cell[] {
  const cells: Cell[] = [];
  const firstX = Math.floor(left / cell) * cell;
  const firstY = Math.floor(top / cell) * cell;
  const maxX = left + width;
  const maxY = top + height;
  const half = cell * 0.5;
  const minCovered = threshold * 255 * cell * cell;

  for (let gy = firstY; gy < maxY; gy += cell) {
    const y0 = Math.max(0, Math.floor(gy - top));
    const y1 = Math.min(height, Math.ceil(gy + cell - top));
    if (y0 >= y1) continue;
    for (let gx = firstX; gx < maxX; gx += cell) {
      const x0 = Math.max(0, Math.floor(gx - left));
      const x1 = Math.min(width, Math.ceil(gx + cell - left));
      if (x0 >= x1) continue;
      let covered = 0;
      for (let y = y0; y < y1; y++) {
        let idx = (y * width + x0) * 4 + 3;
        const end = (y * width + x1) * 4 + 3;
        for (; idx < end; idx += 4) {
          covered += rgba[idx];
        }
      }
      // Cells cut off by the region edge count as empty where they are missing.
      if (covered >= minCovered) {
        cells.push({ x: gx + half, y: gy + half, size: cell });
      }
    }
  }
  return cells;
}

// Position along a Hilbert curve over an n × n grid (n a power of two).
// Neighbours on the curve are neighbours on the page, so pairing two glyphs
// along it keeps each part of a letter moving with its surroundings.
export function hilbertIndex(x: number, y: number, n: number) {
  let d = 0;
  for (let s = n >> 1; s > 0; s >>= 1) {
    const rx = (x & s) > 0 ? 1 : 0;
    const ry = (y & s) > 0 ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    if (ry === 0) {
      if (rx === 1) {
        x = n - 1 - x;
        y = n - 1 - y;
      }
      const tmp = x;
      x = y;
      y = tmp;
    }
  }
  return d;
}

let keyBuf = new Int32Array(256);
let orderBuf = new Int32Array(256);

function ensureScratch(len: number) {
  if (keyBuf.length < len) {
    let cap = keyBuf.length;
    while (cap < len) cap <<= 1;
    keyBuf = new Int32Array(cap);
    orderBuf = new Int32Array(cap);
  }
}

export function orderCells(cells: Cell[]): Cell[] {
  const len = cells.length;
  if (len < 2) return cells;
  let minX = cells[0].x;
  let maxX = minX;
  let minY = cells[0].y;
  let maxY = minY;
  for (let i = 1; i < len; i++) {
    const { x, y } = cells[i];
    if (x < minX) minX = x;
    else if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    else if (y > maxY) maxY = y;
  }
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const invSpan = 63 / span;
  const n = 64;

  ensureScratch(len);
  const keys = keyBuf;
  const order = orderBuf;
  for (let i = 0; i < len; i++) {
    const c = cells[i];
    const hx = Math.min(63, Math.floor((c.x - minX) * invSpan));
    const hy = Math.min(63, Math.floor((c.y - minY) * invSpan));
    keys[i] = hilbertIndex(hx, hy, n);
    order[i] = i;
  }
  const view = order.subarray(0, len);
  view.sort((a, b) => keys[a] - keys[b]);
  const out = new Array<Cell>(len);
  for (let i = 0; i < len; i++) out[i] = cells[view[i]];
  return out;
}

function orderCellsWithVelocity(cells: Cell[], velocities?: Velocity[]): { cells: Cell[]; velocities?: Velocity[] } {
  const len = cells.length;
  if (len < 2) return { cells, velocities };
  let minX = cells[0].x;
  let maxX = minX;
  let minY = cells[0].y;
  let maxY = minY;
  for (let i = 1; i < len; i++) {
    const { x, y } = cells[i];
    if (x < minX) minX = x;
    else if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    else if (y > maxY) maxY = y;
  }
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const invSpan = 63 / span;
  const n = 64;

  ensureScratch(len);
  const keys = keyBuf;
  const order = orderBuf;
  for (let i = 0; i < len; i++) {
    const c = cells[i];
    const hx = Math.min(63, Math.floor((c.x - minX) * invSpan));
    const hy = Math.min(63, Math.floor((c.y - minY) * invSpan));
    keys[i] = hilbertIndex(hx, hy, n);
    order[i] = i;
  }
  const view = order.subarray(0, len);
  view.sort((a, b) => keys[a] - keys[b]);
  const outCells = new Array<Cell>(len);
  const outVel = velocities ? new Array<Velocity>(len) : undefined;
  for (let i = 0; i < len; i++) {
    const idx = view[i];
    outCells[i] = cells[idx];
    if (outVel && velocities) outVel[i] = velocities[idx] ?? { vx: 0, vy: 0 };
  }
  return { cells: outCells, velocities: outVel };
}

// Every source cell and every target cell gets at least one particle. When a
// face has more pixels than the last, sources split; when it has fewer, they
// merge. A glyph with nothing to start from grows out of its own pixels.
export function pairGlyph(from: Cell[], to: Cell[]): Array<[Cell, Cell]> {
  const a = orderCells(from);
  const b = orderCells(to);
  if (!a.length && !b.length) return [];
  if (!a.length) return b.map((cell) => [{ ...cell, size: 0 }, cell]);
  if (!b.length) return a.map((cell) => [cell, { ...cell, size: 0 }]);
  const count = Math.max(a.length, b.length);
  const pairs = new Array<[Cell, Cell]>(count);
  for (let k = 0; k < count; k++) {
    pairs[k] = [
      a[Math.floor((k * a.length) / count)],
      b[Math.floor((k * b.length) / count)],
    ];
  }
  return pairs;
}

export const morphTiming = {
  // Each letter starts a beat after the one before it, left to right.
  stagger: 22,
  jitter: 20,
  duration: 440,
};

function glyphBounds(cells: Cell[]) {
  const len = cells.length;
  if (!len) return { x: 0, y: 0, minY: 0, height: 0 };
  let sumX = 0;
  let sumY = 0;
  let minY = cells[0].y;
  let maxY = minY;
  for (let i = 0; i < len; i++) {
    const { x, y } = cells[i];
    sumX += x;
    sumY += y;
    if (y < minY) minY = y;
    else if (y > maxY) maxY = y;
  }
  return { x: sumX / len, y: sumY / len, minY, height: maxY - minY };
}

// Clamp carried-over velocity so rapid interrupts stay kinetic without scattering.
const MAX_CARRY_VELOCITY = 0.75; // px/ms

function clampVelocity(v: number) {
  if (v > MAX_CARRY_VELOCITY) return MAX_CARRY_VELOCITY;
  if (v < -MAX_CARRY_VELOCITY) return -MAX_CARRY_VELOCITY;
  return v;
}

export function planMorph(
  from: Cell[][],
  to: Cell[][],
  random = Math.random,
  timing = morphTiming,
  options?: MorphOptions,
): Particle[] {
  const particles: Particle[] = [];
  const glyphs = Math.max(from.length, to.length);
  const streak = Math.min(6, Math.max(0, options?.streak ?? 0));
  const originX = options?.originX;
  const velocities = options?.velocities;

  // During rapid taps, compress stagger and duration so trailing letters stay
  // alive together instead of waiting behind an unfinished left-to-right wave.
  const stagger = streak > 0
    ? Math.max(7, timing.stagger * (1 - streak * 0.11))
    : timing.stagger;
  const jitter = streak > 0
    ? Math.max(8, timing.jitter * (1 - streak * 0.1))
    : timing.jitter;
  const duration = streak > 0
    ? Math.max(300, Math.round(timing.duration * (1 - streak * 0.045)))
    : timing.duration;
  const energyBoost = 1 + Math.min(streak, 5) * 0.06;

  // Precompute glyph centers so rapid-tap ripples can radiate from the press.
  const centers = new Array<{ x: number; y: number; minY: number; height: number }>(glyphs);
  const targetBounds = new Array<{ x: number; y: number; minY: number; height: number }>(glyphs);
  let maxDist = 1;
  for (let g = 0; g < glyphs; g++) {
    const src = from[g] ?? [];
    const dst = to[g] ?? [];
    const sb = glyphBounds(src);
    const tb = glyphBounds(dst);
    centers[g] = src.length ? sb : tb;
    targetBounds[g] = tb;
    if (streak > 0 && originX !== undefined) {
      const dist = Math.abs(centers[g].x - originX);
      if (dist > maxDist) maxDist = dist;
    }
  }

  for (let glyph = 0; glyph < glyphs; glyph++) {
    const rawSource = from[glyph] ?? [];
    const rawTarget = to[glyph] ?? [];
    const rawVel = velocities?.[glyph];
    const orderedSrc = options?.fromOrdered
      ? { cells: rawSource, velocities: rawVel }
      : orderCellsWithVelocity(rawSource, rawVel);
    const a = orderedSrc.cells;
    const v = orderedSrc.velocities;
    const b = options?.toOrdered ? rawTarget : orderCells(rawTarget);
    if (!a.length && !b.length) continue;

    const center = centers[glyph];
    const tb = targetBounds[glyph];
    const baseHeight = Math.max(center.height, tb.height);
    const cellRef = (b[0] ?? a[0]).size || 4;
    // Keep lifted voxels clear of the top canvas boundary (especially on phones).
    const topHeadroom = Math.max(4, Math.min(center.minY, tb.minY || center.minY) - cellRef * 1.25);
    const hop = Math.min(30, topHeadroom, baseHeight * 0.15 * energyBoost);

    // Calm clicks sweep left-to-right; rapid tap streaks ripple from the press.
    const waveSlot = streak > 0 && originX !== undefined
      ? (Math.abs(center.x - originX) / maxDist) * Math.max(1, glyphs - 1)
      : glyph;
    const baseDelay = waveSlot * stagger;

    if (!a.length) {
      for (let i = 0; i < b.length; i++) {
        const end = b[i];
        particles.push({
          from: { x: end.x, y: end.y, size: 0 },
          to: end,
          glyph,
          delay: baseDelay + random() * jitter,
          duration,
          hop,
          swell: end.size * 0.9 * energyBoost,
          angle: Math.atan2(end.y - center.y, end.x - center.x),
        });
      }
      continue;
    }

    if (!b.length) {
      for (let i = 0; i < a.length; i++) {
        const start = a[i];
        const vel = v?.[i];
        particles.push({
          from: start,
          to: { x: start.x, y: start.y, size: 0 },
          glyph,
          delay: baseDelay + random() * jitter,
          duration,
          hop,
          swell: start.size * 0.9 * energyBoost,
          angle: Math.atan2(start.y - center.y, start.x - center.x),
          vx: vel ? clampVelocity(vel.vx) : 0,
          vy: vel ? clampVelocity(vel.vy) : 0,
        });
      }
      continue;
    }

    const count = Math.max(a.length, b.length);
    for (let k = 0; k < count; k++) {
      const srcIdx = Math.floor((k * a.length) / count);
      const dstIdx = Math.floor((k * b.length) / count);
      const start = a[srcIdx];
      const end = b[dstIdx];
      const vel = v?.[srcIdx];
      let cvx = vel ? clampVelocity(vel.vx) : 0;
      let cvy = vel ? clampVelocity(vel.vy) : 0;
      const speed = Math.hypot(cvx, cvy);
      const movingFromFlight = speed > 0.01;
      if (movingFromFlight && duration > 0) {
        const travel = Math.hypot(end.x - start.x, end.y - start.y);
        const maxExcursion = Math.min(travel * 0.55 + Math.max(start.size, end.size) * 1.5, 24);
        const maxSpeed = maxExcursion / (duration * (4 / 27));
        if (speed > maxSpeed) {
          const s = maxSpeed / speed;
          cvx *= s;
          cvy *= s;
        }
      }
      particles.push({
        from: start,
        to: end,
        glyph,
        delay: movingFromFlight ? 0 : baseDelay + random() * jitter,
        duration,
        hop,
        swell: Math.max(start.size, end.size) * 0.92 * energyBoost,
        angle: Math.atan2(start.y - center.y, start.x - center.x),
        vx: cvx,
        vy: cvy,
      });
    }
  }
  return particles;
}

// The first appearance is a print pass: letter by letter, a head sweeps
// left to right and each pixel drops two steps onto the page as it passes.
export function planArrival(to: Cell[][], random = Math.random): Particle[] {
  const pass = 34;
  const particles: Particle[] = [];
  for (let glyph = 0; glyph < to.length; glyph++) {
    const cells = to[glyph];
    if (!cells.length) continue;
    let left = cells[0].x;
    let right = left;
    for (let i = 1; i < cells.length; i++) {
      const x = cells[i].x;
      if (x < left) left = x;
      else if (x > right) right = x;
    }
    const width = right - left || 1;
    // Quantize sweep to clean pin columns so the print head feels mechanical.
    for (let i = 0; i < cells.length; i++) {
      const end = cells[i];
      const colFrac = (end.x - left) / width;
      const quantized = Math.round(colFrac * 8) / 8;
      particles.push({
        from: { x: end.x, y: end.y - end.size * 2, size: 0 },
        to: end,
        glyph,
        delay: (glyph + quantized * 0.85) * pass + random() * 5,
        duration: 175,
        hop: 0,
        swell: 0,
        angle: 0,
      });
    }
  }
  return particles;
}

export function morphLength(particles: Particle[]) {
  let longest = 0;
  for (let i = 0; i < particles.length; i++) {
    const end = particles[i].delay + particles[i].duration;
    if (end > longest) longest = end;
  }
  return longest;
}

// C1-smooth quartic ease-in-out: exact 0.5 at midpoint, brisk launch and crisp
// mechanical lock-in as pixels register onto the grid.
export function easeMorph(t: number) {
  if (t < 0.5) {
    const t2 = t * t;
    return 8 * t2 * t2;
  }
  const u = -2 * t + 2;
  const u2 = u * u;
  return 1 - (u2 * u2) * 0.5;
}

export function easeMorphDerivative(t: number) {
  if (t <= 0 || t >= 1) return 0;
  if (t < 0.5) return 32 * t * t * t;
  const u = -2 * t + 2;
  return 4 * u * u * u;
}

export function particleAt(p: Particle, elapsed: number): Cell {
  const t = Math.min(1, Math.max(0, (elapsed - p.delay) / p.duration));
  if (t === 0) return { x: p.from.x, y: p.from.y, size: p.from.size };
  if (t === 1) return { x: p.to.x, y: p.to.y, size: p.to.size };
  const e = easeMorph(t);
  // Zero at both ends, so a pixel starts and lands exactly on its cell.
  const arc = Math.sin(Math.PI * t);
  const oneMinusT = 1 - t;
  const hermite = t * oneMinusT * oneMinusT * p.duration;
  const vx = p.vx ?? 0;
  const vy = p.vy ?? 0;
  return {
    x: p.from.x + (p.to.x - p.from.x) * e + vx * hermite + Math.cos(p.angle) * p.swell * arc,
    y: p.from.y + (p.to.y - p.from.y) * e + vy * hermite + Math.sin(p.angle) * p.swell * arc - p.hop * arc,
    size: p.from.size + (p.to.size - p.from.size) * e,
  };
}

export function particleVelocityAt(p: Particle, elapsed: number): Velocity {
  const t = (elapsed - p.delay) / p.duration;
  if (t <= 0 || t >= 1) return { vx: 0, vy: 0 };
  const invD = 1 / p.duration;
  const de = easeMorphDerivative(t) * invD;
  const dArc = Math.PI * Math.cos(Math.PI * t) * invD;
  const dHermite = (1 - t) * (1 - 3 * t);
  const vx0 = p.vx ?? 0;
  const vy0 = p.vy ?? 0;
  return {
    vx: (p.to.x - p.from.x) * de + vx0 * dHermite + Math.cos(p.angle) * p.swell * dArc,
    vy: (p.to.y - p.from.y) * de + vy0 * dHermite + Math.sin(p.angle) * p.swell * dArc - p.hop * dArc,
  };
}
