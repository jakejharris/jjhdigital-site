import {
  easeMorph, easeMorphDerivative, hilbertIndex, morphTiming, orderCells, planArrival, sampleCells,
  type Cell, type MorphOptions, type Particle,
} from '@/lib/pixel-type';

export type GlyphLayout = Cell[][];

export type MorphStyle = {
  ink: string;
  accent?: string;
  foil?: boolean;
  foilShift?: number;
};

// Opaque live capture handle: either a settled cached GlyphLayout or a
// zero-allocation flat snapshot taken mid-flight from the running engine.
export type LiveSnapshot = {
  glyphs?: GlyphLayout;
  snapToken?: number;
  ordered?: boolean;
};

const MAX_CACHE_ENTRIES = 12;
const MAX_CARRY_VELOCITY = 0.75; // px/ms

let scratch: CanvasRenderingContext2D | null | undefined;
const sampled = new WeakMap<HTMLElement, { fontsSize: number; entries: Map<string, GlyphLayout> }>();

// Fast layout signature for the wordmark: captures face, size, tracking, wrap,
// viewport resizes, and :active press transforms without allocating per-letter
// Range rects on cache hits.
function layoutCacheKey(type: HTMLElement, origin: DOMRect): string {
  const style = getComputedStyle(type);
  let key = `${type.textContent ?? ''}|${style.fontStyle}|${style.fontWeight}|${style.fontSize}|${style.fontFamily}|${style.letterSpacing}`;
  const children = type.children;
  if (children.length > 0) {
    for (let i = 0; i < children.length; i++) {
      const r = children[i].getBoundingClientRect();
      key += `|${Math.round((r.left - origin.left) * 4)},${Math.round((r.top - origin.top) * 4)},${Math.round(r.width * 4)},${Math.round(r.height * 4)}`;
    }
  } else {
    const r = type.getBoundingClientRect();
    key += `|${Math.round((r.left - origin.left) * 4)},${Math.round((r.top - origin.top) * 4)},${Math.round(r.width * 4)},${Math.round(r.height * 4)}`;
  }
  return key;
}

// Rasterizes every character of the rendered wordmark where the browser laid
// it out, so the pixels land exactly on the type that replaces them. Letters
// come back in reading order: J, J, H, D, I, G, I, T, A, L, with each letter's
// cells pre-sorted along the Hilbert curve for fast pairing.
export function sampleWordmark(type: HTMLElement, canvas: HTMLCanvasElement): GlyphLayout {
  scratch ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const ctx = scratch;
  if (!ctx) return [];

  const origin = canvas.getBoundingClientRect();
  const fontsLoaded = document.fonts.status === 'loaded';
  const fontsSize = document.fonts.size;
  let cache = sampled.get(type);
  if (cache && cache.fontsSize !== fontsSize) {
    cache.entries.clear();
    cache.fontsSize = fontsSize;
  }

  const key = fontsLoaded ? layoutCacheKey(type, origin) : '';
  if (fontsLoaded && cache) {
    const hit = cache.entries.get(key);
    if (hit) {
      cache.entries.delete(key);
      cache.entries.set(key, hit);
      return hit;
    }
  }

  const letters: Array<{ char: string; font: string; cell: number; x: number; y: number }> = [];
  const range = document.createRange();
  const walker = document.createTreeWalker(type, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? '';
    const style = getComputedStyle(node.parentElement!);
    const size = parseFloat(style.fontSize);
    const font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
    // About 24 pixels per em still reads as the face it came from.
    const cell = Math.max(2, Math.round(size / 24));
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (!char.trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const box = range.getClientRects()[0];
      if (!box) continue;
      letters.push({ char, font, cell, x: box.left - origin.left, y: box.top - origin.top });
    }
  }

  const glyphs: GlyphLayout = [];
  let activeFont = '';
  for (const { char, font, cell, x: penX, y } of letters) {
    if (activeFont !== font) {
      ctx.font = font;
      activeFont = font;
    }
    const m = ctx.measureText(char);
    const baseline = y + m.fontBoundingBoxAscent;
    const left = Math.floor(penX - m.actualBoundingBoxLeft) - cell;
    const top = Math.floor(baseline - m.actualBoundingBoxAscent) - cell;
    const width = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight) + cell * 2;
    const height = Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) + cell * 2;
    if (width <= 0 || height <= 0) continue;

    // Grow the scratch canvas only when a larger glyph arrives; reusing the
    // backing store avoids destroying and reallocating a bitmap per character.
    if (ctx.canvas.width < width || ctx.canvas.height < height) {
      ctx.canvas.width = Math.max(ctx.canvas.width, width);
      ctx.canvas.height = Math.max(ctx.canvas.height, height);
      ctx.font = font;
      activeFont = font;
    } else {
      ctx.clearRect(0, 0, width, height);
    }

    ctx.fillText(char, penX - left, baseline - top);
    // A low threshold keeps hairlines, like the bar of a Garamond H.
    const cells = sampleCells(ctx.getImageData(0, 0, width, height).data, width, height, left, top, cell, 0.2);
    glyphs.push(orderCells(cells));
  }

  if (fontsLoaded) {
    if (!cache) {
      cache = { fontsSize, entries: new Map() };
      sampled.set(type, cache);
    }
    if (cache.entries.size >= MAX_CACHE_ENTRIES) {
      const oldest = cache.entries.keys().next().value;
      if (oldest !== undefined) cache.entries.delete(oldest);
    }
    cache.entries.set(key, glyphs);
  } else {
    sampled.delete(type);
  }
  return glyphs;
}

export type PixelMorph = ReturnType<typeof createPixelMorph>;

// Jitter has its own little generator, so the page's Math.random stays with
// the deck (and browser checks can steer the deck without moving pixels).
function jitter(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function normalizeStyle(style: string | MorphStyle): MorphStyle {
  return typeof style === 'string' ? { ink: style } : style;
}

function clampVelocity(v: number) {
  if (v > MAX_CARRY_VELOCITY) return MAX_CARRY_VELOCITY;
  if (v < -MAX_CARRY_VELOCITY) return -MAX_CARRY_VELOCITY;
  return v;
}

// Reusable flat typed-array particle buffers eliminate per-frame and
// per-click heap allocations during animation and rapid spam-clicking.
type ParticlePool = {
  cap: number;
  count: number;
  fromX: Float32Array;
  fromY: Float32Array;
  fromSize: Float32Array;
  dx: Float32Array;
  dy: Float32Array;
  dSize: Float32Array;
  toX: Float32Array;
  toY: Float32Array;
  toSize: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  delay: Float32Array;
  duration: Float32Array;
  invDuration: Float32Array;
  hop: Float32Array;
  swellX: Float32Array;
  swellY: Float32Array;
  grid: Float32Array;
  glyph: Uint16Array;
  flags: Uint8Array;
  shadowBuf: Float32Array;
  bodyBuf: Float32Array;
  crestBuf: Float32Array;
};

function createPool(cap: number): ParticlePool {
  return {
    cap,
    count: 0,
    fromX: new Float32Array(cap),
    fromY: new Float32Array(cap),
    fromSize: new Float32Array(cap),
    dx: new Float32Array(cap),
    dy: new Float32Array(cap),
    dSize: new Float32Array(cap),
    toX: new Float32Array(cap),
    toY: new Float32Array(cap),
    toSize: new Float32Array(cap),
    vx: new Float32Array(cap),
    vy: new Float32Array(cap),
    delay: new Float32Array(cap),
    duration: new Float32Array(cap),
    invDuration: new Float32Array(cap),
    hop: new Float32Array(cap),
    swellX: new Float32Array(cap),
    swellY: new Float32Array(cap),
    grid: new Float32Array(cap),
    glyph: new Uint16Array(cap),
    flags: new Uint8Array(cap),
    shadowBuf: new Float32Array(cap * 3),
    bodyBuf: new Float32Array(cap * 3),
    crestBuf: new Float32Array(cap * 3),
  };
}

// Flat zero-allocation snapshot buffer for mid-flight interrupts.
type FlatSnap = {
  cap: number;
  count: number;
  glyphs: number;
  token: number;
  x: Float32Array;
  y: Float32Array;
  size: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  glyphStart: Int32Array;
  glyphLen: Int32Array;
  sortKeys: Int32Array;
  sortOrder: Int32Array;
};

function createSnap(cap: number): FlatSnap {
  return {
    cap,
    count: 0,
    glyphs: 0,
    token: 0,
    x: new Float32Array(cap),
    y: new Float32Array(cap),
    size: new Float32Array(cap),
    vx: new Float32Array(cap),
    vy: new Float32Array(cap),
    glyphStart: new Int32Array(32),
    glyphLen: new Int32Array(32),
    sortKeys: new Int32Array(cap),
    sortOrder: new Int32Array(cap),
  };
}

export function createPixelMorph(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  const random = jitter(Math.floor(performance.now()) % 2147483646 + 1);
  let pool = createPool(1024);
  let snap = createSnap(1024);
  let glyphCount = 0;
  let started = 0;
  let length = 0;
  let frame = 0;
  let cssWidth = 0;
  let cssHeight = 0;
  let mode: 'morph' | 'arrive' = 'morph';
  let inkColor = '';
  let accentColor = '';
  let isFoil = false;
  let foilGradient: CanvasGradient | null = null;
  let finish: (() => void) | undefined;

  // Frame-stamped occupancy grids deduplicate overlapping voxel cells in O(1)
  // without clearing buffers between frames, keeping relief shadows uniform
  // and cutting redundant fillRect overdraw during splits and merges.
  let shadowStamp = new Int32Array(0);
  let bodyStamp = new Int32Array(0);
  let stampCols = 0;
  let stampRows = 0;
  let stampId = 0;

  // Reusable per-glyph bounds scratch arrays (up to 32 letters, zero alloc).
  const srcCenterX = new Float32Array(32);
  const srcCenterY = new Float32Array(32);
  const srcMinY = new Float32Array(32);
  const srcHeight = new Float32Array(32);
  const dstCenterX = new Float32Array(32);
  const dstCenterY = new Float32Array(32);
  const dstMinY = new Float32Array(32);
  const dstHeight = new Float32Array(32);

  function ensurePool(n: number) {
    if (pool.cap >= n) return;
    let cap = pool.cap;
    while (cap < n) cap <<= 1;
    pool = createPool(cap);
  }

  function ensureSnap(n: number, gCount: number) {
    if (snap.cap < n) {
      let cap = snap.cap;
      while (cap < n) cap <<= 1;
      const next = createSnap(cap);
      next.token = snap.token;
      snap = next;
    }
    if (snap.glyphStart.length < gCount) {
      snap.glyphStart = new Int32Array(gCount);
      snap.glyphLen = new Int32Array(gCount);
    }
  }

  function ensureStamps(cols: number, rows: number) {
    const needed = cols * rows;
    if (shadowStamp.length < needed) {
      shadowStamp = new Int32Array(needed);
      bodyStamp = new Int32Array(needed);
      stampId = 0;
    }
    stampCols = cols;
    stampRows = rows;
  }

  function buildFoilGradient(shiftPct: number): CanvasGradient | null {
    if (!ctx || cssWidth <= 0) return null;
    const span = cssWidth * 2.5;
    const offset = -((shiftPct / 100) * (span - cssWidth));
    const grad = ctx.createLinearGradient(offset, 0, offset + span, cssHeight * 0.25);
    grad.addColorStop(0, '#b8862c');
    grad.addColorStop(0.24, '#f3d48a');
    grad.addColorStop(0.42, '#c89a3e');
    grad.addColorStop(0.56, '#fff1c4');
    grad.addColorStop(0.74, '#b8862c');
    grad.addColorStop(1, '#e8c470');
    return grad;
  }

  function fit() {
    const rect = canvas.getBoundingClientRect();
    // The art uses whole and half CSS pixels. Two device pixels per CSS pixel
    // preserve those edges without a nine-times-larger bitmap on a 3× phone.
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round(rect.width * ratio);
    const height = Math.round(rect.height * ratio);
    cssWidth = rect.width;
    cssHeight = rect.height;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function packArrival(particles: Particle[]) {
    const n = particles.length;
    ensurePool(n);
    pool.count = n;
    let maxGlyph = 0;
    let longest = 0;
    const {
      fromX, fromY, fromSize, dx, dy, dSize, toX, toY, toSize,
      vx, vy, delay, duration, invDuration, hop, swellX, swellY, grid, glyph, flags,
    } = pool;

    for (let i = 0; i < n; i++) {
      const p = particles[i];
      const fx = p.from.x;
      const fy = p.from.y;
      const fs = p.from.size;
      const tx = p.to.x;
      const ty = p.to.y;
      const ts = p.to.size;
      fromX[i] = fx;
      fromY[i] = fy;
      fromSize[i] = fs;
      toX[i] = tx;
      toY[i] = ty;
      toSize[i] = ts;
      dx[i] = tx - fx;
      dy[i] = ty - fy;
      dSize[i] = ts - fs;
      vx[i] = 0;
      vy[i] = 0;
      delay[i] = p.delay;
      duration[i] = p.duration;
      invDuration[i] = 1 / p.duration;
      hop[i] = 0;
      swellX[i] = 0;
      swellY[i] = 0;
      grid[i] = ts || fs || 2;
      glyph[i] = p.glyph;
      flags[i] = 1;
      if (p.glyph + 1 > maxGlyph) maxGlyph = p.glyph + 1;
      const end = p.delay + p.duration;
      if (end > longest) longest = end;
    }
    glyphCount = maxGlyph;
    return longest;
  }

  // Captures the live morph state into reusable flat typed arrays with zero
  // JS object allocations, grouped by glyph and sorted along the Hilbert curve.
  function captureIntoSnap(): number {
    const elapsed = performance.now() - started;
    const n = pool.count;
    const gCount = glyphCount;
    ensureSnap(n, Math.max(1, gCount));
    snap.count = n;
    snap.glyphs = gCount;
    snap.token += 1;

    const { glyphStart, glyphLen, x: sx, y: sy, size: ss, vx: svx, vy: svy, sortKeys, sortOrder } = snap;
    const {
      fromX, fromY, fromSize, dx, dy, dSize, toX, toY, toSize,
      vx, vy, delay, duration, invDuration, hop, swellX, swellY, grid, glyph,
    } = pool;

    for (let g = 0; g < gCount; g++) glyphLen[g] = 0;
    for (let i = 0; i < n; i++) glyphLen[glyph[i]] += 1;
    let offset = 0;
    for (let g = 0; g < gCount; g++) {
      glyphStart[g] = offset;
      offset += glyphLen[g];
      glyphLen[g] = 0;
    }

    for (let i = 0; i < n; i++) {
      const g = glyph[i];
      const dst = glyphStart[g] + glyphLen[g]++;
      const tRaw = (elapsed - delay[i]) * invDuration[i];
      if (tRaw <= 0) {
        sx[dst] = fromX[i];
        sy[dst] = fromY[i];
        ss[dst] = fromSize[i];
        svx[dst] = 0;
        svy[dst] = 0;
      } else if (tRaw >= 1) {
        sx[dst] = toX[i];
        sy[dst] = toY[i];
        ss[dst] = toSize[i];
        svx[dst] = 0;
        svy[dst] = 0;
      } else {
        const t = tRaw;
        const e = easeMorph(t);
        const arc = Math.sin(Math.PI * t);
        const oneMinusT = 1 - t;
        const dur = duration[i];
        const hermite = t * oneMinusT * oneMinusT * dur;
        const rx = fromX[i] + dx[i] * e + vx[i] * hermite + swellX[i] * arc;
        const ry = fromY[i] + dy[i] * e + vy[i] * hermite + swellY[i] * arc - hop[i] * arc;
        const rawSize = fromSize[i] + dSize[i] * e;
        const gStep = t < 0.25 ? Math.max(1, Math.round(fromSize[i])) : grid[i];
        const halfG = gStep * 0.5;
        sx[dst] = Math.round((rx - halfG) / gStep) * gStep + halfG;
        sy[dst] = Math.round((ry - halfG) / gStep) * gStep + halfG;
        ss[dst] = Math.max(1, Math.round(rawSize));

        const invD = invDuration[i];
        const de = easeMorphDerivative(t) * invD;
        const dArc = Math.PI * Math.cos(Math.PI * t) * invD;
        const dHermite = oneMinusT * (1 - 3 * t);
        svx[dst] = clampVelocity(dx[i] * de + vx[i] * dHermite + swellX[i] * dArc);
        svy[dst] = clampVelocity(dy[i] * de + vy[i] * dHermite + swellY[i] * dArc - hop[i] * dArc);
      }
    }

    // Order each glyph slice along a Hilbert curve in-place via index sort.
    for (let g = 0; g < gCount; g++) {
      const start = glyphStart[g];
      const len = glyphLen[g];
      if (len < 2) {
        if (len === 1) sortOrder[start] = start;
        continue;
      }
      let minX = sx[start];
      let maxX = minX;
      let minY = sy[start];
      let maxY = minY;
      for (let i = start + 1; i < start + len; i++) {
        const px = sx[i];
        const py = sy[i];
        if (px < minX) minX = px;
        else if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        else if (py > maxY) maxY = py;
      }
      const span = Math.max(maxX - minX, maxY - minY) || 1;
      const invSpan = 63 / span;
      for (let k = 0; k < len; k++) {
        const idx = start + k;
        const hx = Math.min(63, Math.floor((sx[idx] - minX) * invSpan));
        const hy = Math.min(63, Math.floor((sy[idx] - minY) * invSpan));
        sortKeys[idx] = hilbertIndex(hx, hy, 64);
        sortOrder[idx] = idx;
      }
      sortOrder.subarray(start, start + len).sort((a, b) => sortKeys[a] - sortKeys[b]);
    }
    return snap.token;
  }

  // Plans a morph directly into the flat particle pool with zero intermediate
  // Particle/Cell/Velocity object allocations.
  function planDirectIntoPool(
    fromSnap: LiveSnapshot,
    to: GlyphLayout,
    options?: MorphOptions,
  ): number {
    const useFlatSnap = fromSnap.snapToken !== undefined && fromSnap.snapToken === snap.token;
    const fromGlyphs = fromSnap.glyphs;
    const glyphs = Math.min(32, Math.max(useFlatSnap ? snap.glyphs : (fromGlyphs?.length ?? 0), to.length));

    const streak = Math.min(6, Math.max(0, options?.streak ?? 0));
    const originX = options?.originX;
    const stagger = streak > 0 ? Math.max(7, morphTiming.stagger * (1 - streak * 0.11)) : morphTiming.stagger;
    const jitterMs = streak > 0 ? Math.max(8, morphTiming.jitter * (1 - streak * 0.1)) : morphTiming.jitter;
    const dur = streak > 0 ? Math.max(300, Math.round(morphTiming.duration * (1 - streak * 0.045))) : morphTiming.duration;
    const invDur = 1 / dur;
    const energyBoost = 1 + Math.min(streak, 5) * 0.06;

    // Pass 1: total particle count and per-glyph centroids/bounds.
    let totalCount = 0;
    let maxDist = 1;
    for (let g = 0; g < glyphs; g++) {
      const aLen = useFlatSnap
        ? (g < snap.glyphs ? snap.glyphLen[g] : 0)
        : (fromGlyphs?.[g]?.length ?? 0);
      const bCells = to[g];
      const bLen = bCells ? bCells.length : 0;
      totalCount += Math.max(aLen, bLen);

      if (aLen > 0) {
        let sumX = 0;
        let sumY = 0;
        let minY = Infinity;
        let maxY = -Infinity;
        if (useFlatSnap) {
          const start = snap.glyphStart[g];
          for (let i = start; i < start + aLen; i++) {
            const px = snap.x[i];
            const py = snap.y[i];
            sumX += px;
            sumY += py;
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;
          }
        } else {
          const aCells = fromGlyphs![g];
          for (let i = 0; i < aLen; i++) {
            const c = aCells[i];
            sumX += c.x;
            sumY += c.y;
            if (c.y < minY) minY = c.y;
            if (c.y > maxY) maxY = c.y;
          }
        }
        srcCenterX[g] = sumX / aLen;
        srcCenterY[g] = sumY / aLen;
        srcMinY[g] = minY;
        srcHeight[g] = maxY - minY;
      } else {
        srcCenterX[g] = 0;
        srcCenterY[g] = 0;
        srcMinY[g] = 0;
        srcHeight[g] = 0;
      }

      if (bLen > 0) {
        let sumX = 0;
        let sumY = 0;
        let minY = Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < bLen; i++) {
          const c = bCells[i];
          sumX += c.x;
          sumY += c.y;
          if (c.y < minY) minY = c.y;
          if (c.y > maxY) maxY = c.y;
        }
        dstCenterX[g] = sumX / bLen;
        dstCenterY[g] = sumY / bLen;
        dstMinY[g] = minY;
        dstHeight[g] = maxY - minY;
      } else {
        dstCenterX[g] = 0;
        dstCenterY[g] = 0;
        dstMinY[g] = 0;
        dstHeight[g] = 0;
      }

      if (streak > 0 && originX !== undefined) {
        const cx = aLen > 0 ? srcCenterX[g] : dstCenterX[g];
        const dist = Math.abs(cx - originX);
        if (dist > maxDist) maxDist = dist;
      }
    }

    ensurePool(totalCount);
    pool.count = totalCount;
    glyphCount = glyphs;

    const {
      fromX, fromY, fromSize, dx, dy, dSize, toX, toY, toSize,
      vx, vy, delay, duration, invDuration, hop, swellX, swellY, grid, glyph, flags,
    } = pool;

    let out = 0;
    let longest = 0;

    for (let g = 0; g < glyphs; g++) {
      const aLen = useFlatSnap
        ? (g < snap.glyphs ? snap.glyphLen[g] : 0)
        : (fromGlyphs?.[g]?.length ?? 0);
      const bCells = to[g];
      const bLen = bCells ? bCells.length : 0;
      if (aLen === 0 && bLen === 0) continue;

      const cx = aLen > 0 ? srcCenterX[g] : dstCenterX[g];
      const cy = aLen > 0 ? srcCenterY[g] : dstCenterY[g];
      const baseHeight = Math.max(srcHeight[g], dstHeight[g]);
      const cellRef = bLen > 0
        ? bCells[0].size
        : (useFlatSnap ? snap.size[snap.glyphStart[g]] : fromGlyphs![g][0].size) || 4;
      const refMinY = aLen > 0
        ? (bLen > 0 ? Math.min(srcMinY[g], dstMinY[g]) : srcMinY[g])
        : dstMinY[g];
      const topHeadroom = Math.max(4, refMinY - cellRef * 1.25);
      const gHop = Math.min(30, topHeadroom, baseHeight * 0.15 * energyBoost);

      const waveSlot = streak > 0 && originX !== undefined
        ? (Math.abs(cx - originX) / maxDist) * Math.max(1, glyphs - 1)
        : g;
      const baseDelay = waveSlot * stagger;

      const count = Math.max(aLen, bLen);
      const snapStart = useFlatSnap ? snap.glyphStart[g] : 0;
      const aCells = useFlatSnap ? null : (fromSnap.ordered ? fromGlyphs![g] : orderCells(fromGlyphs![g] ?? []));

      for (let k = 0; k < count; k++) {
        let fx: number;
        let fy: number;
        let fs: number;
        let fvx = 0;
        let fvy = 0;
        let tx: number;
        let ty: number;
        let ts: number;

        if (aLen === 0) {
          const end = bCells[k];
          fx = end.x;
          fy = end.y;
          fs = 0;
          tx = end.x;
          ty = end.y;
          ts = end.size;
        } else if (bLen === 0) {
          if (useFlatSnap) {
            const idx = snap.sortOrder[snapStart + k];
            fx = snap.x[idx];
            fy = snap.y[idx];
            fs = snap.size[idx];
            fvx = snap.vx[idx];
            fvy = snap.vy[idx];
          } else {
            const start = aCells![k];
            fx = start.x;
            fy = start.y;
            fs = start.size;
          }
          tx = fx;
          ty = fy;
          ts = 0;
        } else {
          const srcIdx = Math.floor((k * aLen) / count);
          const dstIdx = Math.floor((k * bLen) / count);
          if (useFlatSnap) {
            const idx = snap.sortOrder[snapStart + srcIdx];
            fx = snap.x[idx];
            fy = snap.y[idx];
            fs = snap.size[idx];
            fvx = snap.vx[idx];
            fvy = snap.vy[idx];
          } else {
            const start = aCells![srcIdx];
            fx = start.x;
            fy = start.y;
            fs = start.size;
          }
          const end = bCells[dstIdx];
          tx = end.x;
          ty = end.y;
          ts = end.size;
        }

        const pGrid = ts || fs || 2;
        const ddx = tx - fx;
        const ddy = ty - fy;
        const carrySpeed = Math.hypot(fvx, fvy);
        const movingFromFlight = useFlatSnap && carrySpeed > 0.01;
        if (movingFromFlight && dur > 0) {
          const travel = Math.hypot(ddx, ddy);
          const maxExcursion = Math.min(travel * 0.55 + Math.max(fs, ts) * 1.5, 24);
          const maxSpeed = maxExcursion / (dur * (4 / 27));
          if (carrySpeed > maxSpeed) {
            const scaleV = maxSpeed / carrySpeed;
            fvx *= scaleV;
            fvy *= scaleV;
          }
        }
        const pDelay = movingFromFlight ? 0 : baseDelay + random() * jitterMs;
        const swellMag = (fs > ts ? fs : ts) * 0.92 * energyBoost;
        const rx = fx - cx;
        const ry = fy - cy;
        const dist = Math.hypot(rx, ry);

        fromX[out] = fx;
        fromY[out] = fy;
        fromSize[out] = fs;
        toX[out] = tx;
        toY[out] = ty;
        toSize[out] = ts;
        dx[out] = ddx;
        dy[out] = ddy;
        dSize[out] = ts - fs;
        vx[out] = fvx;
        vy[out] = fvy;
        delay[out] = pDelay;
        duration[out] = dur;
        invDuration[out] = invDur;
        hop[out] = gHop;
        if (dist > 0.001) {
          const scale = swellMag / dist;
          swellX[out] = rx * scale;
          swellY[out] = ry * scale;
        } else {
          swellX[out] = swellMag;
          swellY[out] = 0;
        }
        grid[out] = pGrid;
        glyph[out] = g;
        flags[out] = (Math.abs(ddx) + Math.abs(ddy) > pGrid * 0.9 || Math.abs(ts - fs) >= 1) ? 1 : 0;
        if (pDelay + dur > longest) longest = pDelay + dur;
        out += 1;
      }
    }
    return longest;
  }

  function draw(now: number) {
    if (!ctx) return;
    const elapsed = now - started;
    const clearW = cssWidth > 0 ? cssWidth : canvas.width;
    const clearH = cssHeight > 0 ? cssHeight : canvas.height;
    ctx.clearRect(0, 0, clearW, clearH);

    const n = pool.count;
    const {
      fromX, fromY, fromSize, dx, dy, dSize, toX, toY, toSize,
      vx, vy, delay, duration, invDuration, hop, swellX, swellY, grid, flags,
      shadowBuf, bodyBuf, crestBuf,
    } = pool;

    const isMorph = mode === 'morph';
    const hasAccent = isFoil || (accentColor !== '' && accentColor !== inkColor);
    const baseGrid = n > 0 ? Math.max(2, grid[0]) : 4;
    const cols = Math.ceil(clearW / baseGrid) + 8;
    const rows = Math.ceil(clearH / baseGrid) + 8;
    ensureStamps(cols, rows);
    if (++stampId >= 0x7fffff) {
      shadowStamp.fill(0);
      bodyStamp.fill(0);
      stampId = 1;
    }
    const stampShift = stampId << 5;

    let shadowLen = 0;
    let bodyLen = 0;
    let crestLen = 0;

    for (let i = 0; i < n; i++) {
      const tRaw = (elapsed - delay[i]) * invDuration[i];
      let x: number;
      let y: number;
      let size: number;
      let arc = 0;
      let lift = 0;
      let isCrest = false;

      if (tRaw <= 0) {
        x = fromX[i];
        y = fromY[i];
        size = fromSize[i];
      } else if (tRaw >= 1) {
        x = toX[i];
        y = toY[i];
        size = toSize[i];
      } else {
        const t = tRaw;
        const e = easeMorph(t);
        arc = Math.sin(Math.PI * t);
        const oneMinusT = 1 - t;
        const hermite = t * oneMinusT * oneMinusT * duration[i];
        lift = hop[i] * arc;
        x = fromX[i] + dx[i] * e + vx[i] * hermite + swellX[i] * arc;
        y = fromY[i] + dy[i] * e + vy[i] * hermite + swellY[i] * arc - lift;
        size = fromSize[i] + dSize[i] * e;
        if (hasAccent) {
          if (isMorph) {
            // Tight wave-crest shimmer band traveling across relocating pixels.
            isCrest = (flags[i] & 1) !== 0 && t > 0.38 && t < 0.54;
          } else {
            // Print-head pin strike glint as each column stamps into the page.
            isCrest = t > 0.18 && t < 0.46;
          }
        }
      }

      if (size < 0.5) continue;

      // Every frame is a clean bitmap: pixels hold their source grid and size
      // on frame 0 so rapid interrupts never visually jump, then register onto
      // the target letter's grid once flight is under way.
      const g = isMorph && tRaw < 0.25 && fromSize[i] >= 1 ? Math.max(1, Math.round(fromSize[i])) : grid[i];
      // Mid-flight, open a 1px hairline between voxels on larger grids so the
      // pixel lattice reads crisply, then fuse solid as letters land.
      const maxSide = isMorph && tRaw >= 0.25 && g >= 4 && arc > 0.3 ? g - 1 : g;
      const side = Math.min(maxSide, Math.max(1, Math.round(size)));
      const halfG = g * 0.5;
      const col = Math.round((x - halfG) / g);
      const row = Math.round((y - halfG) / g);
      const inset = (g - side) * 0.5;
      const left = col * g + inset;
      const top = row * g + inset;

      // Airborne voxels cast a crisp grid-snapped relief shadow beneath them.
      if (isMorph && lift >= 2.2 && g === baseGrid) {
        const steps = lift > g * 2.1 ? 2 : 1;
        const sc = col + steps + 4;
        const sr = row + steps + 4;
        if (sc >= 0 && sc < stampCols && sr >= 0 && sr < stampRows) {
          const sIdx = sr * stampCols + sc;
          if (shadowStamp[sIdx] !== stampId) {
            shadowStamp[sIdx] = stampId;
            shadowBuf[shadowLen++] = (col + steps) * g + inset;
            shadowBuf[shadowLen++] = (row + steps) * g + inset;
            shadowBuf[shadowLen++] = side;
          }
        }
      }

      if (isCrest) {
        crestBuf[crestLen++] = left;
        crestBuf[crestLen++] = top;
        crestBuf[crestLen++] = side;
      } else {
        const bc = col + 4;
        const br = row + 4;
        if (g === baseGrid && bc >= 0 && bc < stampCols && br >= 0 && br < stampRows) {
          const bIdx = br * stampCols + bc;
          const tag = stampShift | (side & 31);
          if (bodyStamp[bIdx] >= tag) continue;
          bodyStamp[bIdx] = tag;
        }
        bodyBuf[bodyLen++] = left;
        bodyBuf[bodyLen++] = top;
        bodyBuf[bodyLen++] = side;
      }
    }

    if (shadowLen > 0) {
      ctx.globalAlpha = isFoil ? 0.22 : 0.13;
      ctx.fillStyle = inkColor;
      ctx.beginPath();
      for (let i = 0; i < shadowLen; i += 3) {
        ctx.rect(shadowBuf[i], shadowBuf[i + 1], shadowBuf[i + 2], shadowBuf[i + 2]);
      }
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    if (bodyLen > 0) {
      ctx.fillStyle = foilGradient ?? inkColor;
      ctx.beginPath();
      for (let i = 0; i < bodyLen; i += 3) {
        ctx.rect(bodyBuf[i], bodyBuf[i + 1], bodyBuf[i + 2], bodyBuf[i + 2]);
      }
      ctx.fill();
    }

    if (crestLen > 0) {
      ctx.fillStyle = isFoil ? '#fff6d6' : accentColor;
      ctx.beginPath();
      for (let i = 0; i < crestLen; i += 3) {
        ctx.rect(crestBuf[i], crestBuf[i + 1], crestBuf[i + 2], crestBuf[i + 2]);
      }
      ctx.fill();
    }

    if (elapsed < length) {
      frame = requestAnimationFrame(draw);
    } else {
      frame = 0;
      pool.count = 0;
      glyphCount = 0;
      foilGradient = null;
      const onDone = finish;
      finish = undefined;
      onDone?.();
    }
  }

  function startPlayback(totalLength: number, styleInput: string | MorphStyle, playMode: 'morph' | 'arrive', onDone: () => void) {
    cancelAnimationFrame(frame);
    if (!ctx) return onDone();
    const style = normalizeStyle(styleInput);
    mode = playMode;
    inkColor = style.ink;
    accentColor = style.accent ?? '';
    isFoil = Boolean(style.foil);
    foilGradient = isFoil ? buildFoilGradient(style.foilShift ?? 35) : null;
    finish = onDone;
    length = totalLength;
    started = performance.now();
    draw(started);
  }

  return {
    get running() {
      return frame !== 0;
    },
    fit,
    // Where every pixel is right now, grouped by letter, for external inspection.
    current(): GlyphLayout {
      captureIntoSnap();
      const layout: GlyphLayout = new Array(snap.glyphs);
      for (let g = 0; g < snap.glyphs; g++) {
        const start = snap.glyphStart[g];
        const len = snap.glyphLen[g];
        const cells = new Array<Cell>(len);
        for (let k = 0; k < len; k++) {
          const idx = snap.sortOrder[start + k];
          cells[k] = { x: snap.x[idx], y: snap.y[idx], size: snap.size[idx] };
        }
        layout[g] = cells;
      }
      return layout;
    },
    // Zero-allocation live capture used when a new tap interrupts a running morph.
    capture(): LiveSnapshot {
      return { snapToken: captureIntoSnap(), ordered: true };
    },
    morph(
      from: GlyphLayout | LiveSnapshot,
      to: GlyphLayout,
      style: string | MorphStyle,
      onDone: () => void,
      options?: MorphOptions,
    ) {
      const fromSnap: LiveSnapshot = Array.isArray(from) ? { glyphs: from, ordered: options?.fromOrdered } : from;
      const total = planDirectIntoPool(fromSnap, to, options);
      startPlayback(total, style, 'morph', onDone);
    },
    arrive(to: GlyphLayout, style: string | MorphStyle, onDone: () => void) {
      const total = packArrival(planArrival(to, random));
      startPlayback(total, style, 'arrive', onDone);
    },
    setFoilShift(pct: number) {
      if (isFoil && frame !== 0 && ctx) {
        foilGradient = buildFoilGradient(pct);
      }
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      finish = undefined;
      pool.count = 0;
      glyphCount = 0;
      foilGradient = null;
      ctx?.clearRect(0, 0, cssWidth > 0 ? cssWidth : canvas.width, cssHeight > 0 ? cssHeight : canvas.height);
    },
  };
}
