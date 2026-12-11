import * as THREE from 'three';
import {
  FRONTIER_EXPLAINER,
  FRONTIER_TITLE,
  formatSignedDelta,
  shortPointName,
  type FrontierSummary,
  type ParetoPoint,
} from '@/lib/papers/context-folding-data';

// The 3D Pareto frontier ridge: one continuous square beam through the exact cap centre of
// every non-dominated pillar, a square collar around each of those caps, and a vellum
// curtain that drops from the hovered segment to the floor. Everything solid lives in one
// merged geometry, so the ridge costs two draw calls at rest and four while hovered.

export type FrontierVertex = {
  // Exact data vertex: the centre of the pillar's cap.
  pos: THREE.Vector3;
  // Half the side of the square collar drawn around that cap.
  collarHalf: number;
};

export type FrontierPick = {
  segment: number;
  // 0 at the segment's lower-compression end, 1 at the other.
  t: number;
  point: THREE.Vector3;
  // How far the pointer ray passes from the beam's centre line, in CSS pixels, and how far
  // along the ray that happens. Zero for picks that did not come from a pointer.
  pixelGap: number;
  depth: number;
};

export type FrontierRidge = {
  group: THREE.Group;
  segmentCount: number;
  // reveal: 0..1 along the whole path (entrance). hover: 0..1 highlight mix.
  update: (reveal: number, hover: number) => void;
  setThickness: (scale: number) => void;
  setActiveSegment: (segment: number) => void;
  applyTheme: (accent: THREE.Color, ink: THREE.Color, isDark: boolean) => void;
  pick: (
    ray: THREE.Ray,
    worldPerPixel: (distance: number) => number,
    pixelRadius: number,
  ) => FrontierPick | null;
  pickAt: (segment: number, t: number) => FrontierPick;
  // Middle of the longest segment: where the keyboard handle sits.
  midpoint: FrontierPick;
  // Exact position of frontier vertex `index` (segment s runs from vertex s to vertex s + 1).
  vertexAt: (index: number) => THREE.Vector3;
};

const BEAM_HALF = 0.04;
const COLLAR_BAR = 0.03;
const FLOOR_Y = 0.02;
const HATCH_STEP = 0.5;
const MIN_HIT_RADIUS = 0.3;
const MAX_HIT_RADIUS = 0.95;

const BOX_TRIANGLES = [
  0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 0, 1, 2, 0, 2, 3, 4, 5,
  6, 4, 6, 7,
];
const BOX_EDGES = [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

// Writes the 8 corners of a box that runs from p0 to p1 with cross-section half-extents u and v.
function writeBox(
  out: Float32Array,
  boxIndex: number,
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  u: THREE.Vector3,
  v: THREE.Vector3,
) {
  let o = boxIndex * 24;
  for (let end = 0; end < 2; end++) {
    const p = end === 0 ? p0 : p1;
    for (let c = 0; c < 4; c++) {
      const su = c === 0 || c === 3 ? -1 : 1;
      const sv = c < 2 ? -1 : 1;
      out[o++] = p.x + su * u.x + sv * v.x;
      out[o++] = p.y + su * u.y + sv * v.y;
      out[o++] = p.z + su * u.z + sv * v.z;
    }
  }
}

export function createFrontierRidge(vertices: readonly FrontierVertex[]): FrontierRidge {
  if (vertices.length < 2) {
    throw new Error('createFrontierRidge: a ridge needs at least two frontier vertices.');
  }

  const segmentCount = vertices.length - 1;
  const dirs: THREE.Vector3[] = [];
  const sideAxes: THREE.Vector3[] = [];
  const upAxes: THREE.Vector3[] = [];
  const lengths: number[] = [];
  // Path length travelled when the ridge reaches each vertex.
  const reach: number[] = [0];
  const worldUp = new THREE.Vector3(0, 1, 0);

  for (let s = 0; s < segmentCount; s++) {
    const dir = vertices[s + 1].pos.clone().sub(vertices[s].pos);
    const len = Math.max(1e-4, dir.length());
    dir.divideScalar(len);
    // Upright square section: one axis stays level, so the beam reads as a drafted rail.
    const side = new THREE.Vector3().crossVectors(dir, worldUp);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    const up = new THREE.Vector3().crossVectors(side, dir).normalize();
    dirs.push(dir);
    sideAxes.push(side);
    upAxes.push(up);
    lengths.push(len);
    reach.push(reach[s] + len);
  }
  const total = reach[segmentCount];

  // --- Solid geometry: one box per beam segment, then four collar bars per vertex ---
  const boxCount = segmentCount + vertices.length * 4;
  const positions = new Float32Array(boxCount * 24);
  const positionAttr = new THREE.BufferAttribute(positions, 3);
  positionAttr.setUsage(THREE.DynamicDrawUsage);

  const solidIndex: number[] = [];
  for (let b = 0; b < boxCount; b++) {
    for (const i of BOX_TRIANGLES) solidIndex.push(b * 8 + i);
  }
  const solidGeo = new THREE.BufferGeometry();
  solidGeo.setAttribute('position', positionAttr);
  solidGeo.setIndex(solidIndex);

  const solidMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const solid = new THREE.Mesh(solidGeo, solidMat);
  solid.castShadow = true;
  solid.frustumCulled = false;
  solid.renderOrder = 5;

  // Hairline ink edges on the beam only; they share the solid's vertex buffer.
  const edgeIndex: number[] = [];
  for (let s = 0; s < segmentCount; s++) {
    for (const i of BOX_EDGES) edgeIndex.push(s * 8 + i);
  }
  const edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute('position', positionAttr);
  edgeGeo.setIndex(edgeIndex);
  const edgeMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0 });
  const edges = new THREE.LineSegments(edgeGeo, edgeMat);
  edges.frustumCulled = false;
  edges.renderOrder = 6;

  // --- Vellum curtain under the active segment (hover only) ---
  const maxHatch = Math.ceil(Math.max(...lengths) / HATCH_STEP) + 2;
  const curtainPositions = new Float32Array(12);
  const curtainGeo = new THREE.BufferGeometry();
  curtainGeo.setAttribute('position', new THREE.BufferAttribute(curtainPositions, 3));
  curtainGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const curtainMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const curtain = new THREE.Mesh(curtainGeo, curtainMat);
  curtain.frustumCulled = false;
  curtain.renderOrder = 3;
  curtain.visible = false;

  const hatchPositions = new Float32Array(maxHatch * 6);
  const hatchGeo = new THREE.BufferGeometry();
  hatchGeo.setAttribute('position', new THREE.BufferAttribute(hatchPositions, 3));
  const hatchMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0 });
  const hatch = new THREE.LineSegments(hatchGeo, hatchMat);
  hatch.frustumCulled = false;
  hatch.renderOrder = 4;
  hatch.visible = false;

  const group = new THREE.Group();
  group.add(solid, edges, curtain, hatch);

  let thickness = 1;
  let isDark = false;
  const accentBase = new THREE.Color();
  const tmpA = new THREE.Vector3();
  const tmpU = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const barStart = new THREE.Vector3();
  const barEnd = new THREE.Vector3();
  const onRay = new THREE.Vector3();
  const onSegment = new THREE.Vector3();

  function update(reveal: number, hover: number) {
    const travelled = clamp01(reveal) * total;
    const beamHalf = BEAM_HALF * thickness * (1 + 0.35 * hover);

    for (let s = 0; s < segmentCount; s++) {
      const shown = clamp01((travelled - reach[s]) / lengths[s]);
      const a = vertices[s].pos;
      tmpA.copy(a).addScaledVector(dirs[s], lengths[s] * shown);
      tmpU.copy(sideAxes[s]).multiplyScalar(beamHalf);
      tmpV.copy(upAxes[s]).multiplyScalar(beamHalf);
      writeBox(positions, s, a, tmpA, tmpU, tmpV);
    }

    // Each collar grows as the ridge arrives at its pillar.
    const lead = 0.35;
    for (let k = 0; k < vertices.length; k++) {
      const arrived =
        k === 0 ? clamp01(travelled / lead) : clamp01((travelled - reach[k] + lead) / lead);
      const c = vertices[k].pos;
      const half = vertices[k].collarHalf * arrived * (1 + 0.16 * hover);
      const bar = COLLAR_BAR * thickness * arrived * (1 + 0.2 * hover);
      const inset = half - bar;
      const base = segmentCount + k * 4;

      // Two bars along x, two along z, forming a level square frame around the cap.
      tmpU.set(0, bar, 0);
      tmpV.set(0, 0, bar);
      for (let i = 0; i < 2; i++) {
        const z = c.z + (i === 0 ? -inset : inset);
        barStart.set(c.x - half, c.y, z);
        barEnd.set(c.x + half, c.y, z);
        writeBox(positions, base + i, barStart, barEnd, tmpU, tmpV);
      }
      tmpV.set(bar, 0, 0);
      for (let i = 0; i < 2; i++) {
        const x = c.x + (i === 0 ? -inset : inset);
        barStart.set(x, c.y, c.z - half);
        barEnd.set(x, c.y, c.z + half);
        writeBox(positions, base + 2 + i, barStart, barEnd, tmpU, tmpV);
      }
    }
    positionAttr.needsUpdate = true;

    const present = clamp01(reveal * 5);
    solid.visible = present > 0;
    edges.visible = present > 0;
    edgeMat.opacity = (0.42 + 0.4 * hover) * present;

    solidMat.color.copy(accentBase);
    if (hover > 0) solidMat.color.offsetHSL(0, 0.05 * hover, (isDark ? 0.08 : 0.05) * hover);

    const curtainOn = hover > 0.01;
    curtain.visible = curtainOn;
    hatch.visible = curtainOn;
    curtainMat.opacity = (isDark ? 0.16 : 0.12) * hover;
    hatchMat.opacity = (isDark ? 0.6 : 0.5) * hover;
  }

  function setActiveSegment(segment: number) {
    const s = Math.max(0, Math.min(segmentCount - 1, segment));
    const a = vertices[s].pos;
    const b = vertices[s + 1].pos;

    curtainPositions.set([a.x, a.y, a.z, b.x, b.y, b.z, b.x, FLOOR_Y, b.z, a.x, FLOOR_Y, a.z]);
    curtainGeo.attributes.position.needsUpdate = true;

    // Floor trace plus evenly spaced drop lines: the height profile of this stretch of ridge.
    let o = 0;
    hatchPositions[o++] = a.x; hatchPositions[o++] = FLOOR_Y; hatchPositions[o++] = a.z;
    hatchPositions[o++] = b.x; hatchPositions[o++] = FLOOR_Y; hatchPositions[o++] = b.z;
    let lines = 1;
    for (let i = 1; lines < maxHatch; i++) {
      const t = (i * HATCH_STEP) / lengths[s];
      if (t > 1 - 0.3 / lengths[s]) break;
      tmpA.lerpVectors(a, b, t);
      hatchPositions[o++] = tmpA.x; hatchPositions[o++] = tmpA.y; hatchPositions[o++] = tmpA.z;
      hatchPositions[o++] = tmpA.x; hatchPositions[o++] = FLOOR_Y; hatchPositions[o++] = tmpA.z;
      lines += 1;
    }
    hatchGeo.attributes.position.needsUpdate = true;
    hatchGeo.setDrawRange(0, lines * 2);
  }

  function pickAt(segment: number, t: number): FrontierPick {
    const s = Math.max(0, Math.min(segmentCount - 1, segment));
    const tt = clamp01(t);
    return {
      segment: s,
      t: tt,
      point: new THREE.Vector3().lerpVectors(vertices[s].pos, vertices[s + 1].pos, tt),
      pixelGap: 0,
      depth: 0,
    };
  }

  // A hit tube around every segment. Its radius is at least `pixelRadius` on screen at the
  // depth of the hit, so the thin beam never needs pixel hunting, however far the camera is.
  function pick(
    ray: THREE.Ray,
    worldPerPixel: (distance: number) => number,
    pixelRadius: number,
  ): FrontierPick | null {
    let best: FrontierPick | null = null;
    let bestScore = Infinity;
    for (let s = 0; s < segmentCount; s++) {
      const a = vertices[s].pos;
      const b = vertices[s + 1].pos;
      // A ray that passes dead through the beam can come back a hair below zero.
      const gap = Math.sqrt(Math.max(0, ray.distanceSqToSegment(a, b, onRay, onSegment)));
      const depth = onRay.distanceTo(ray.origin);
      const unit = Math.max(1e-6, worldPerPixel(depth));
      const radius = Math.max(MIN_HIT_RADIUS, Math.min(MAX_HIT_RADIUS, pixelRadius * unit));
      const score = gap / radius;
      if (score <= 1 && score < bestScore) {
        bestScore = score;
        best = {
          segment: s,
          t: clamp01(onSegment.distanceTo(a) / lengths[s]),
          point: onSegment.clone(),
          pixelGap: gap / unit,
          depth,
        };
      }
    }
    return best;
  }

  let longest = 0;
  for (let s = 1; s < segmentCount; s++) {
    if (lengths[s] > lengths[longest]) longest = s;
  }
  const midpoint = pickAt(longest, 0.5);

  return {
    group,
    segmentCount,
    update,
    setThickness: (scale) => {
      thickness = scale;
    },
    setActiveSegment,
    applyTheme: (accent, ink, dark) => {
      accentBase.copy(accent);
      isDark = dark;
      edgeMat.color.copy(ink);
      curtainMat.color.copy(accent);
      hatchMat.color.copy(accent);
    },
    pick,
    pickAt,
    midpoint,
    vertexAt: (index) => vertices[Math.max(0, Math.min(vertices.length - 1, index))].pos,
  };
}

// --- Tooltip ---

export type FrontierTipPlacement = { left: number; top: number };

export type ScreenRect = { left: number; top: number; right: number; bottom: number };

function overlapArea(a: ScreenRect, b: ScreenRect): number {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
}

// Tries the plate above, below, right, and left of the anchor, each clamped fully inside the
// stage, and keeps the one that hides the least of `keepClear` (the hovered stretch of ridge).
// Ties go to the earlier side, so the plate sits above or below whenever that is just as good.
export function placeFrontierTip(input: {
  anchorX: number;
  anchorY: number;
  width: number;
  height: number;
  stageWidth: number;
  stageHeight: number;
  pad: number;
  gap: number;
  keepClear?: ScreenRect;
}): FrontierTipPlacement {
  const { anchorX, anchorY, width, height, stageWidth, stageHeight, pad, gap } = input;
  const maxLeft = Math.max(pad, stageWidth - pad - width);
  const maxTop = Math.max(pad, stageHeight - pad - height);
  const clampTo = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const centredLeft = anchorX - width / 2;
  const centredTop = anchorY - height / 2;
  const keepClear = input.keepClear ?? {
    left: anchorX - gap / 2,
    top: anchorY - gap / 2,
    right: anchorX + gap / 2,
    bottom: anchorY + gap / 2,
  };

  const candidates: [number, number][] = [
    [centredLeft, anchorY - gap - height],
    [centredLeft, anchorY + gap],
    [anchorX + gap, centredTop],
    [anchorX - gap - width, centredTop],
  ];

  let best: FrontierTipPlacement = { left: pad, top: pad };
  let bestCost = Infinity;
  for (const [wantLeft, wantTop] of candidates) {
    const left = clampTo(wantLeft, pad, maxLeft);
    const top = clampTo(wantTop, pad, maxTop);
    const cost = overlapArea(
      { left, top, right: left + width, bottom: top + height },
      keepClear,
    );
    if (cost < bestCost - 0.5) {
      bestCost = cost;
      best = { left: Math.round(left), top: Math.round(top) };
    }
  }
  return best;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function methodValues(p: ParetoPoint): string {
  return `${p.comp.toFixed(2)}x · ${p.retr.toFixed(1)}% R · ${p.agg.toFixed(1)}% A`;
}

// Rebuilds the tooltip for one segment of the active dataset's frontier.
export function renderFrontierTip(
  tip: HTMLElement,
  summary: FrontierSummary,
  activeSegment: number,
  colorOf: (point: ParetoPoint) => string,
) {
  const segment = summary.segments[activeSegment] ?? null;

  const head = el('div', 'p3d-ft-head');
  head.append(
    el('span', 'p3d-ft-title', FRONTIER_TITLE),
    el('span', 'p3d-ft-count', summary.countLabel),
  );
  const nodes: HTMLElement[] = [head, el('p', 'p3d-ft-explainer', FRONTIER_EXPLAINER)];

  if (segment) {
    const block = el('div', 'p3d-ft-segment');
    const pair = el('div', 'p3d-ft-pair');
    pair.append(
      el('span', 'p3d-ft-pair-name', shortPointName(segment.from)),
      el('span', 'p3d-ft-pair-arrow', 'to'),
      el('span', 'p3d-ft-pair-name', shortPointName(segment.to)),
    );
    const deltas = el('dl', 'p3d-ft-deltas');
    const rows: [string, string][] = [
      ['Compression', formatSignedDelta(segment.dComp, 2, 'x')],
      ['Retrieval', formatSignedDelta(segment.dRetr, 1, ' pts')],
      ['Aggregation', formatSignedDelta(segment.dAgg, 1, ' pts')],
    ];
    for (const [label, value] of rows) {
      const cell = el('div', 'p3d-ft-delta');
      cell.append(el('dt', '', label), el('dd', '', value));
      deltas.append(cell);
    }
    block.append(pair, deltas);
    nodes.push(block);
  }

  const list = el('ol', 'p3d-ft-list');
  list.setAttribute('aria-label', 'Frontier methods ordered by compression');
  for (const method of summary.methods) {
    const onSegment = segment !== null && (method === segment.from || method === segment.to);
    const row = el('li', onSegment ? 'p3d-ft-row is-endpoint' : 'p3d-ft-row');
    const swatch = el('span', 'p3d-ft-swatch');
    swatch.style.background = colorOf(method);
    row.append(
      swatch,
      el('span', 'p3d-ft-name', shortPointName(method)),
      el('span', 'p3d-ft-values', methodValues(method)),
    );
    list.append(row);
  }
  nodes.push(list);

  tip.replaceChildren(...nodes);
}
