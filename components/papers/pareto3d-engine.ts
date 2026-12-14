import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  describeFrontier,
  shortPointName,
  type FrontierSummary,
  type ParetoData,
  type ParetoPoint,
} from '@/lib/papers/context-folding-data';
import {
  createFrontierRidge,
  placeFrontierTip,
  renderFrontierTip,
  type FrontierPick,
  type FrontierRidge,
  type ScreenRect,
} from './pareto3d-frontier';
import {
  computeHeroCameraPose,
  computeHeroDistScale,
  computeWalkthroughCameraPose,
  evaluateSettledBeatFrame,
  evaluateWalkthroughFrame,
  HERO_GUIDES_MAX_OPACITY,
  interpolateCameraPose,
  interpolateWalkthroughFrames,
  RETRACTED_FOOTPAD_OPACITY,
  RETRACTED_PILLAR_SCALE,
  sampleWalkthroughCamera,
  selectWalkthroughAnchors,
  WALKTHROUGH_BEAT_SETTLE_TIMES,
  WALKTHROUGH_BEAT_STARTS,
  WALKTHROUGH_CALLOUT_SCALE_THRESHOLD,
  WALKTHROUGH_STEP_TRANSITION_MS,
  WALKTHROUGH_TOTAL_SEC,
  type CameraPose,
  type WalkthroughAnchors,
  type WalkthroughFrame,
  type WalkthroughLifecycleState,
  type WalkthroughStepIndex,
} from './pareto3d-walkthrough';

export type { WalkthroughLifecycleState, WalkthroughStepIndex };
export type CameraPreset = 'hero' | 'top' | 'side' | 'front';
export type LabelMode = 'hover' | 'all' | 'off';

export const LABEL_LINGER_MS = 3000;

export type Pareto3DEngineWalkthroughApi = {
  playWalkthrough: () => void;
  pauseWalkthrough: () => void;
  setWalkthroughStep: (step: WalkthroughStepIndex, animate?: boolean) => void;
};

export type Pareto3DEngineOptions = {
  dataset?: string;
  initialPreset?: CameraPreset;
  labelMode?: LabelMode;
  autoOrbit?: boolean;
  autoWalkthrough?: boolean;
  initialSelectedId?: string | null;
  initialHiddenPointIds?: readonly string[];
  onSelect?: (point: ParetoPoint | null, datasetKey: string) => void;
  onHover?: (point: ParetoPoint | null, datasetKey: string) => void;
  onPopoverChange?: (point: ParetoPoint | null, datasetKey: string) => void;
  onWalkthroughChange?: (
    step: WalkthroughStepIndex,
    lifecycle: WalkthroughLifecycleState,
    focusPoint: ParetoPoint | null,
  ) => void;
  onStateChange?: (state: Pareto3DEngineState) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
};

export type Pareto3DEngineState = {
  dataset: string;
  preset: CameraPreset;
  labelMode: LabelMode;
  autoOrbit: boolean;
  selectedPointId: string | null;
  hoveredPointId: string | null;
  popoverPointId: string | null;
  frontierActive: boolean;
  walkthroughStep: WalkthroughStepIndex;
  walkthroughState: WalkthroughLifecycleState;
};

export type Pareto3DEngineHandle = Pareto3DEngineWalkthroughApi & {
  setCameraPreset: (preset: CameraPreset, animate?: boolean) => void;
  setDataset: (datasetKey: string) => void;
  setHiddenPointIds: (ids: readonly string[]) => void;
  setLabelMode: (mode: LabelMode) => void;
  setAutoOrbit: (enabled: boolean) => void;
  selectPoint: (pointId: string | null) => void;
  closePopover: () => void;
  focusPointLabel: (pointId: string) => void;
  syncPopoverElement: (el: HTMLElement | null, pointId: string | null) => void;
  getPointColor: (pointId: string) => string | null;
  resetView: () => void;
  syncTheme: () => void;
  getState: () => Pareto3DEngineState;
  dispose: () => void;
};

const STAGE_W = 10.0;
const STAGE_D = 10.0;
const STAGE_H = 8.2;

type ThemeTokens = {
  background: THREE.Color;
  ink: THREE.Color;
  body: THREE.Color;
  accent: THREE.Color;
  isDark: boolean;
  backgroundHex: string;
  inkHex: string;
  bodyHex: string;
  accentHex: string;
};

// Architectural drafting-ink swatches calibrated for high contrast on light
// drafting papers (Ivory, Moss, Sand) and dark papers (Blueprint, Carbon).
const LIGHT_METHOD_COLORS: Record<string, string> = {
  cf_phase: '#0f766e',
  cf_witness: '#2b4c7e',
  cf_witness_val: '#4338ca',
  cf_count_fixed: '#1e6262',
  cf_count_realloc_noreplay: '#365874',
  h2o_q4_replay: '#b45309',
  h2o_q4_noreplay: '#8e4b19',
  quest_query_aware: '#2b4c7e',
  sparse_only: '#1e6262',
  hybrid_delta: '#8e4b19',
  h2o_age_norm: '#6a5620',
  fixed_grid_ablation: '#5a5f64',
  token_topk_surprise: '#365874',
  streaming_rerotated: '#415c46',
  snapkv_maxpool5: '#7c3f2e',
};

const DARK_METHOD_COLORS: Record<string, string> = {
  cf_phase: '#5eead4',
  cf_witness: '#9ec2ff',
  cf_witness_val: '#a5b4fc',
  cf_count_fixed: '#7ed9cb',
  cf_count_realloc_noreplay: '#8ec7ea',
  h2o_q4_replay: '#f3b267',
  h2o_q4_noreplay: '#eb9d8a',
  quest_query_aware: '#9ec2ff',
  sparse_only: '#7ed9cb',
  hybrid_delta: '#f3aa84',
  h2o_age_norm: '#e8cd7e',
  fixed_grid_ablation: '#b5bec9',
  token_topk_surprise: '#8ec7ea',
  streaming_rerotated: '#a4d1aa',
  snapkv_maxpool5: '#eb9d8a',
};

const FALLBACK_LIGHT_GROUP: Record<string, string> = {
  ol: '#2b4c7e',
  ablation: '#2e5d63',
  baseline: '#7d5022',
};

const FALLBACK_DARK_GROUP: Record<string, string> = {
  ol: '#9ec2ff',
  ablation: '#8ad4d0',
  baseline: '#e8b67f',
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function colorLuminance(c: THREE.Color): number {
  // THREE.Color stores linear sRGB channels, so standard luminance weights apply directly.
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

function readThemeTokens(): ThemeTokens {
  const styles =
    typeof window !== 'undefined' ? getComputedStyle(document.documentElement) : null;
  const backgroundHex = styles?.getPropertyValue('--homepage-background').trim() || '#f6f4ee';
  const inkHex = styles?.getPropertyValue('--homepage-ink').trim() || '#292722';
  const bodyHex = styles?.getPropertyValue('--homepage-body').trim() || '#625e55';
  const accentHex = styles?.getPropertyValue('--homepage-accent').trim() || '#963e2c';

  const background = new THREE.Color(backgroundHex);
  const ink = new THREE.Color(inkHex);
  const body = new THREE.Color(bodyHex);
  const accent = new THREE.Color(accentHex);
  const isDark = colorLuminance(background) < 0.28;

  return {
    background,
    ink,
    body,
    accent,
    isDark,
    backgroundHex,
    inkHex,
    bodyHex,
    accentHex,
  };
}

export function resolvePointColor(point: ParetoPoint, theme: ThemeTokens): string {
  if (point.hero) return theme.accentHex;
  if (point.group === 'oracle') return theme.inkHex;
  if (theme.isDark) {
    if (DARK_METHOD_COLORS[point.id]) return DARK_METHOD_COLORS[point.id];
    if (point.group === 'ours') return theme.accentHex;
    return FALLBACK_DARK_GROUP[point.group] ?? theme.bodyHex;
  }
  if (LIGHT_METHOD_COLORS[point.id]) return LIGHT_METHOD_COLORS[point.id];
  if (point.group === 'ours') return theme.accentHex;
  return FALLBACK_LIGHT_GROUP[point.group] ?? theme.bodyHex;
}

function generateTicks(min: number, max: number, step: number): number[] {
  const ticks: number[] = [];
  const start = Math.ceil(min / step) * step;
  for (let v = start; v <= max + 1e-6; v += step) {
    const rounded = Math.round(v * 100) / 100;
    if (rounded >= min - 1e-6 && rounded <= max + 1e-6) {
      ticks.push(rounded);
    }
  }
  return ticks;
}

function computeCameraPreset(preset: CameraPreset, aspect: number) {
  // Keep the full 3D drafting cube framed with clean margins across wide desktop
  // and narrow phone canvases (320px-402px).
  const distScale = computeHeroDistScale(aspect);

  switch (preset) {
    case 'top':
      return {
        pos: new THREE.Vector3(0.0, 29.8 * distScale, 1.6 * distScale),
        target: new THREE.Vector3(0.0, 0.2, 0.15),
      };
    case 'side':
      return {
        pos: new THREE.Vector3(0.0, 4.1, 29.0 * distScale),
        target: new THREE.Vector3(0.0, 3.65, 0.0),
      };
    case 'front':
      return {
        pos: new THREE.Vector3(29.0 * distScale, 4.1, 0.0),
        target: new THREE.Vector3(0.0, 3.65, 0.0),
      };
    case 'hero':
    default:
      return computeHeroCameraPose(aspect);
  }
}

function computePixelRatio(viewportWidth: number): number {
  const raw = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  return Math.min(raw, viewportWidth < 640 ? 1.5 : 2);
}

type AxisMarker = {
  el: HTMLDivElement;
  pos: THREE.Vector3;
  axis: 'x' | 'y' | 'z';
  fullText: string;
  shortText: string;
  isTitle: boolean;
  isVertical: boolean;
  tickValue: number | null;
  isEndpoint: boolean;
  cachedW: number;
  cachedH: number;
  lastOpacity: string;
  lastTransform: string;
};

type PointEntry = {
  idx: number;
  point: ParetoPoint;
  group: THREE.Group;
  columnGroup: THREE.Group;
  capGroup: THREE.Group;
  footPad: THREE.Mesh;
  hitMesh: THREE.Mesh;
  labelEl: HTMLButtonElement;
  leaderLine: SVGLineElement;
  wx: number;
  wz: number;
  targetHeight: number;
  colWidth: number;
  capSize: number;
  isHero: boolean;
  isOracle: boolean;
  hoverMix: number;
  pillarScale: number;
  capScale: number;
  pillarOpacity: number;
  footPadMix: number;
  pillarMaterials: THREE.MeshStandardMaterial[];
  edgeMaterials: THREE.LineBasicMaterial[];
  swatchEl: HTMLSpanElement;
  cachedW: number;
  cachedH: number;
  lastOpacity: string;
  lastTransform: string;
  lastZIndex: string;
  lastVisible: boolean;
  lastLine: string;
  lastCapX: number;
  lastCapY: number;
};

let frontierTipSeq = 0;

function createLineSegments(
  positions: number[],
  color: THREE.ColorRepresentation,
  opacity: number,
): THREE.LineSegments {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  return new THREE.LineSegments(geo, mat);
}

export function mountPareto3DEngine(
  container: HTMLElement,
  data: ParetoData,
  options: Pareto3DEngineOptions = {},
): Pareto3DEngineHandle {
  const datasetKeys = Object.keys(data.datasets);
  if (datasetKeys.length === 0) {
    throw new Error('mountPareto3DEngine: data.datasets must contain at least one dataset.');
  }

  const initialDataset =
    options.dataset && data.datasets[options.dataset] ? options.dataset : datasetKeys[0];
  const initialPreset: CameraPreset = options.initialPreset ?? 'hero';
  const autoWalkthroughEnabled = options.autoWalkthrough ?? true;
  const reducedMotionQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  let prefersReducedMotion = Boolean(reducedMotionQuery?.matches);
  let hasAutoWalkthroughStarted = prefersReducedMotion || !autoWalkthroughEnabled;
  let meetsAutoplayRatio = false;
  let orbitResumeTimer: ReturnType<typeof setTimeout> | null = null;

  let theme = readThemeTokens();
  let hiddenPointIds = new Set<string>(options.initialHiddenPointIds ?? []);

  // --- DOM shell inside the stage container ---
  const root = document.createElement('div');
  root.className = 'p3d-stage';
  // A labelled group, not an image: the stage holds real buttons (callouts, frontier handle).
  root.setAttribute('role', 'group');
  root.setAttribute(
    'aria-label',
    'Interactive 3D voxel Pareto frontier comparing KV compression ratio, exact retrieval, and distributed aggregation.',
  );

  const canvasWrap = document.createElement('div');
  canvasWrap.className = 'p3d-canvas-wrap';
  root.appendChild(canvasWrap);

  const overlay = document.createElement('div');
  overlay.className = 'p3d-overlay';
  const leaderSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  leaderSvg.setAttribute('class', 'p3d-leaders');
  leaderSvg.setAttribute('aria-hidden', 'true');
  overlay.appendChild(leaderSvg);
  root.appendChild(overlay);

  // Frontier tooltip: a drafting plate with a leader to the hovered point on the ridge, and a
  // small focusable handle on the ridge so keyboard and touch users can open the same plate.
  frontierTipSeq += 1;
  const frontierTipEl = document.createElement('div');
  frontierTipEl.className = 'p3d-frontier-tip';
  frontierTipEl.id = `p3d-frontier-tip-${frontierTipSeq}`;
  frontierTipEl.setAttribute('role', 'tooltip');
  frontierTipEl.dataset.open = 'false';
  overlay.appendChild(frontierTipEl);

  const frontierHandleEl = document.createElement('button');
  frontierHandleEl.type = 'button';
  frontierHandleEl.className = 'p3d-frontier-handle';
  frontierHandleEl.setAttribute('aria-describedby', frontierTipEl.id);
  frontierHandleEl.setAttribute('aria-expanded', 'false');
  frontierHandleEl.style.opacity = '0';
  frontierHandleEl.style.pointerEvents = 'none';
  frontierHandleEl.tabIndex = -1;
  overlay.appendChild(frontierHandleEl);

  const frontierLeader = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  frontierLeader.setAttribute('class', 'p3d-frontier-leader');
  frontierLeader.setAttribute('opacity', '0');
  const frontierAnchor = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  frontierAnchor.setAttribute('class', 'p3d-frontier-anchor');
  frontierAnchor.setAttribute('width', '7');
  frontierAnchor.setAttribute('height', '7');
  frontierAnchor.setAttribute('opacity', '0');
  leaderSvg.append(frontierLeader, frontierAnchor);

  container.appendChild(root);

  // --- Three.js renderer (matte drafting aesthetic, transparent paper pass-through) ---
  const initWidth = Math.max(container.clientWidth || root.clientWidth || 640, 260);
  const initHeight = Math.max(container.clientHeight || root.clientHeight || 420, 260);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    root.remove();
    throw err;
  }
  const isCoarsePointer =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false;

  renderer.setPixelRatio(computePixelRatio(initWidth));
  renderer.setSize(initWidth, initHeight, false);
  renderer.shadowMap.enabled = false;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  canvasWrap.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(34, initWidth / initHeight, 0.1, 160);
  const initCam = computeCameraPreset(initialPreset, initWidth / initHeight);
  camera.position.copy(initCam.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  // OrbitControls sets canvas.style.touchAction = 'none', which traps vertical page scroll on phones.
  // Restore 'pan-y' on coarse pointers so vertical swipes scroll the page while horizontal drags orbit.
  if (isCoarsePointer || initWidth < 640) {
    renderer.domElement.style.touchAction = 'pan-y';
  }
  controls.enableDamping = !prefersReducedMotion;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 10;
  controls.maxDistance = 54;
  controls.maxPolarAngle = Math.PI * 0.488;
  controls.minPolarAngle = 0.05;
  controls.target.copy(initCam.target);
  controls.update();

  // --- Architectural Daylight / Drafting Lighting ---
  const hemiLight = new THREE.HemisphereLight(0xfffdf8, 0xd8d2c5, 1.15);
  scene.add(hemiLight);

  const shadowRes = initWidth < 640 ? 512 : 1024;
  const keyLight = new THREE.DirectionalLight(0xfff9ee, 1.35);
  keyLight.position.set(12, 19, 11);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(shadowRes, shadowRes);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 48;
  keyLight.shadow.camera.left = -9.5;
  keyLight.shadow.camera.right = 9.5;
  keyLight.shadow.camera.top = 10.5;
  keyLight.shadow.camera.bottom = -8.5;
  keyLight.shadow.bias = -0.0006;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xeef2f7, 0.55);
  fillLight.position.set(-11, 10, -9);
  scene.add(fillLight);

  // --- Coordinate Mapping ---
  const axX = data.axes.x;
  const axY = data.axes.y;
  const axZ = data.axes.z;

  const mapX = (x: number) => -STAGE_W / 2 + ((x - axX.min) / (axX.max - axX.min)) * STAGE_W;
  const mapZ = (y: number) => STAGE_D / 2 - ((y - axY.min) / (axY.max - axY.min)) * STAGE_D;
  const mapY = (z: number) => ((z - axZ.min) / (axZ.max - axZ.min)) * STAGE_H;

  // --- Architectural Drafting Stage (Paper Plinth + Coordinate Planes + Ticks) ---
  const stageGroup = new THREE.Group();
  scene.add(stageGroup);

  const floorGeo = new THREE.BoxGeometry(STAGE_W + 0.14, 0.22, STAGE_D + 0.14);
  const floorMat = new THREE.MeshStandardMaterial({
    roughness: 0.94,
    metalness: 0.0,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0, -0.11, 0);
  floorMesh.receiveShadow = true;
  stageGroup.add(floorMesh);

  const floorSlabEdgeMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.35 });
  const floorSlabEdge = new THREE.LineSegments(new THREE.EdgesGeometry(floorGeo), floorSlabEdgeMat);
  floorSlabEdge.position.copy(floorMesh.position);
  stageGroup.add(floorSlabEdge);

  // Left Side Wall (x = axX.min, facing +x)
  const wallSideGroup = new THREE.Group();
  const wallSideMat = new THREE.MeshStandardMaterial({
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
    side: THREE.FrontSide,
  });
  const wallSideMesh = new THREE.Mesh(new THREE.PlaneGeometry(STAGE_D, STAGE_H), wallSideMat);
  wallSideMesh.position.set(-STAGE_W / 2, STAGE_H / 2, 0);
  wallSideMesh.rotation.y = Math.PI / 2;
  wallSideMesh.receiveShadow = true;
  wallSideGroup.add(wallSideMesh);
  stageGroup.add(wallSideGroup);

  // Back Wall (y = axY.max, facing +z)
  const wallBackGroup = new THREE.Group();
  const wallBackMat = new THREE.MeshStandardMaterial({
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
    side: THREE.FrontSide,
  });
  const wallBackMesh = new THREE.Mesh(new THREE.PlaneGeometry(STAGE_W, STAGE_H), wallBackMat);
  wallBackMesh.position.set(0, STAGE_H / 2, -STAGE_D / 2);
  wallBackMesh.receiveShadow = true;
  wallBackGroup.add(wallBackMesh);
  stageGroup.add(wallBackGroup);

  const xTicks = [1, 2, 4, 8].filter((v) => v >= axX.min && v <= axX.max);
  if (xTicks.length < 2) {
    xTicks.splice(0, xTicks.length, ...generateTicks(axX.min, axX.max, 2));
  }
  const yStep = axY.max - axY.min > 70 ? 20 : 10;
  const zStep = axZ.max - axZ.min > 75 ? 20 : 10;
  const yTicks = generateTicks(axY.min, axY.max, yStep);
  const zTicks = generateTicks(axZ.min, axZ.max, zStep);

  const yFloor = 0.008;
  const floorGridPos: number[] = [];
  const floorXTickPos: number[] = [];
  const floorYRightTickPos: number[] = [];
  const floorYLeftTickPos: number[] = [];
  for (const xv of xTicks) {
    const wx = mapX(xv);
    floorGridPos.push(wx, yFloor, -STAGE_D / 2, wx, yFloor, STAGE_D / 2);
    floorXTickPos.push(wx, yFloor, STAGE_D / 2, wx, yFloor, STAGE_D / 2 + 0.22);
  }
  for (const yv of yTicks) {
    const wz = mapZ(yv);
    floorGridPos.push(-STAGE_W / 2, yFloor, wz, STAGE_W / 2, yFloor, wz);
    floorYRightTickPos.push(STAGE_W / 2, yFloor, wz, STAGE_W / 2 + 0.22, yFloor, wz);
    floorYLeftTickPos.push(-STAGE_W / 2, yFloor, wz, -STAGE_W / 2 - 0.22, yFloor, wz);
  }
  const floorGridLines = createLineSegments(floorGridPos, 0x292722, 0.14);
  const floorXTickLines = createLineSegments(floorXTickPos, 0x292722, 0.52);
  const floorYRightTickLines = createLineSegments(floorYRightTickPos, 0x292722, 0.52);
  const floorYLeftTickLines = createLineSegments(floorYLeftTickPos, 0x292722, 0.52);
  floorYLeftTickLines.visible = false;
  const floorBorderLines = createLineSegments(
    [
      -STAGE_W / 2, yFloor, -STAGE_D / 2, STAGE_W / 2, yFloor, -STAGE_D / 2,
      STAGE_W / 2, yFloor, -STAGE_D / 2, STAGE_W / 2, yFloor, STAGE_D / 2,
      STAGE_W / 2, yFloor, STAGE_D / 2, -STAGE_W / 2, yFloor, STAGE_D / 2,
      -STAGE_W / 2, yFloor, STAGE_D / 2, -STAGE_W / 2, yFloor, -STAGE_D / 2,
    ],
    0x292722,
    0.42,
  );
  stageGroup.add(
    floorGridLines,
    floorXTickLines,
    floorYRightTickLines,
    floorYLeftTickLines,
    floorBorderLines,
  );

  const wxSide = -STAGE_W / 2 + 0.012;
  const wallSideGridPos: number[] = [];
  const zFrontLeftTickPos: number[] = [];
  for (const yv of yTicks) {
    const wz = mapZ(yv);
    wallSideGridPos.push(wxSide, 0, wz, wxSide, STAGE_H, wz);
  }
  for (const zv of zTicks) {
    const wy = mapY(zv);
    wallSideGridPos.push(wxSide, wy, -STAGE_D / 2, wxSide, wy, STAGE_D / 2);
    zFrontLeftTickPos.push(-STAGE_W / 2, wy, STAGE_D / 2, -STAGE_W / 2, wy, STAGE_D / 2 + 0.22);
  }
  const wallSideGrid = createLineSegments(wallSideGridPos, 0x292722, 0.14);
  const wallSideBorder = createLineSegments(
    [
      wxSide, 0, -STAGE_D / 2, wxSide, STAGE_H, -STAGE_D / 2,
      wxSide, STAGE_H, -STAGE_D / 2, wxSide, STAGE_H, STAGE_D / 2,
      wxSide, STAGE_H, STAGE_D / 2, wxSide, 0, STAGE_D / 2,
    ],
    0x292722,
    0.42,
  );
  wallSideGroup.add(wallSideGrid, wallSideBorder);

  const wzBack = -STAGE_D / 2 + 0.012;
  const wallBackGridPos: number[] = [];
  const zBackLeftTickPos: number[] = [];
  for (const xv of xTicks) {
    const wx = mapX(xv);
    wallBackGridPos.push(wx, 0, wzBack, wx, STAGE_H, wzBack);
  }
  for (const zv of zTicks) {
    const wy = mapY(zv);
    wallBackGridPos.push(-STAGE_W / 2, wy, wzBack, STAGE_W / 2, wy, wzBack);
    zBackLeftTickPos.push(-STAGE_W / 2, wy, -STAGE_D / 2, -STAGE_W / 2 - 0.22, wy, -STAGE_D / 2);
  }
  const wallBackGrid = createLineSegments(wallBackGridPos, 0x292722, 0.14);
  const wallBackBorder = createLineSegments(
    [
      -STAGE_W / 2, STAGE_H, wzBack, STAGE_W / 2, STAGE_H, wzBack,
      -STAGE_W / 2, STAGE_H, wzBack, -STAGE_W / 2, 0, wzBack,
      STAGE_W / 2, STAGE_H, wzBack, STAGE_W / 2, 0, wzBack,
    ],
    0x292722,
    0.42,
  );
  wallBackGroup.add(wallBackGrid, wallBackBorder);
  const zFrontLeftTickLines = createLineSegments(zFrontLeftTickPos, 0x292722, 0.52);
  const zBackLeftTickLines = createLineSegments(zBackLeftTickPos, 0x292722, 0.52);
  zBackLeftTickLines.visible = false;
  stageGroup.add(zFrontLeftTickLines, zBackLeftTickLines);

  // --- Projected Axis Ticks & Titles ---
  const axisMarkers: AxisMarker[] = [];

  function addAxisMarker(
    className: string,
    text: string,
    worldPos: THREE.Vector3,
    axis: 'x' | 'y' | 'z',
    shortText?: string,
    tickValue: number | null = null,
    isEndpoint = false,
  ) {
    const el = document.createElement('div');
    el.className = className;
    el.textContent = text;
    el.dataset.axis = axis;
    el.setAttribute('aria-hidden', 'true');
    overlay.appendChild(el);
    axisMarkers.push({
      el,
      pos: worldPos,
      axis,
      fullText: text,
      shortText: shortText ?? text,
      isTitle: className.includes('p3d-axis-title'),
      isVertical: className.includes('is-vertical'),
      tickValue,
      isEndpoint,
      cachedW: 0,
      cachedH: 0,
      lastOpacity: '',
      lastTransform: '',
    });
    return el;
  }

  for (let i = 0; i < xTicks.length; i++) {
    const xv = xTicks[i];
    addAxisMarker(
      'p3d-axis-tick',
      `${xv}`,
      new THREE.Vector3(mapX(xv), 0, STAGE_D / 2 + 0.5),
      'x',
      undefined,
      xv,
      i === 0 || i === xTicks.length - 1,
    );
  }
  for (let i = 0; i < yTicks.length; i++) {
    const yv = yTicks[i];
    addAxisMarker(
      'p3d-axis-tick',
      `${yv}`,
      new THREE.Vector3(STAGE_W / 2 + 0.5, 0, mapZ(yv)),
      'y',
      undefined,
      yv,
      i === 0 || i === yTicks.length - 1,
    );
  }
  for (let i = 0; i < zTicks.length; i++) {
    const zv = zTicks[i];
    addAxisMarker(
      'p3d-axis-tick',
      `${zv}`,
      new THREE.Vector3(-STAGE_W / 2 - 0.35, mapY(zv), STAGE_D / 2 + 0.55),
      'z',
      undefined,
      zv,
      i === 0 || i === zTicks.length - 1,
    );
  }

  addAxisMarker(
    'p3d-axis-title',
    'KV Compression (x, higher = less RAM)',
    new THREE.Vector3(-1.35, -1.05, STAGE_D / 2 + 2.45),
    'x',
    'KV Compression (x, ↑\uFE0E)',
  );
  addAxisMarker(
    'p3d-axis-title',
    'Exact Retrieval (%, higher = better)',
    new THREE.Vector3(STAGE_W / 2 + 2.35, -1.35, 0.25),
    'y',
    'Retrieval (%, ↑\uFE0E)',
  );
  addAxisMarker(
    'p3d-axis-title is-vertical',
    'Distributed Aggregation (%, higher = better)',
    new THREE.Vector3(-STAGE_W / 2 - 1.55, STAGE_H * 0.44, STAGE_D / 2 + 1.45),
    'z',
    'Aggregation (%, ↑\uFE0E)',
  );

  let overlayMetricsDirty = true;
  let lastOverlayModeKey = '';
  let shadowDirty = true;

  // --- Dynamic Dataset Group & Crosshair ---
  const dataGroup = new THREE.Group();
  scene.add(dataGroup);

  const chGeo = new THREE.BufferGeometry();
  chGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  const chMat = new THREE.LineBasicMaterial({ color: theme.accent, transparent: true, opacity: 0.65 });
  const floorCrosshair = new THREE.LineSegments(chGeo, chMat);
  floorCrosshair.visible = false;
  scene.add(floorCrosshair);

  const state = {
    datasetKey: initialDataset,
    activePreset: initialPreset,
    labelMode: (options.labelMode ?? 'hover') as LabelMode,
    autoOrbitEnabled: options.autoOrbit ?? false,
    autoOrbitPausedUntil: 0,
    canvasHoveredId: null as string | null,
    labelHoveredId: null as string | null,
    labelFocusedId: null as string | null,
    hoveredId: null as string | null,
    pinnedId: (options.initialSelectedId ?? null) as string | null,
    popoverPointId: null as string | null,
    // Frontier ridge: hover follows the pointer or keyboard focus, pinned survives it.
    frontierHover: null as FrontierPick | null,
    frontierPinned: null as FrontierPick | null,
    frontierMix: 0,
    frontierReveal: prefersReducedMotion || !autoWalkthroughEnabled ? 1 : 0,
    frontierPulse: 0,
    heroGuidesOpacity: prefersReducedMotion || !autoWalkthroughEnabled ? HERO_GUIDES_MAX_OPACITY : 0,
    walkthroughStep: (prefersReducedMotion || !autoWalkthroughEnabled ? 3 : 0) as WalkthroughStepIndex,
    walkthroughState: (
      prefersReducedMotion ? 'reduced' : !autoWalkthroughEnabled ? 'settled' : 'idle'
    ) as WalkthroughLifecycleState,
    walkthroughPlaying: false,
    walkthroughTimeSec:
      prefersReducedMotion || !autoWalkthroughEnabled ? WALKTHROUGH_TOTAL_SEC : 0,
    walkthroughFocusId: null as string | null,
    walkthroughStepTransition: null as null | {
      startTime: number;
      duration: number;
      targetStep: WalkthroughStepIndex;
      fromFrame: WalkthroughFrame;
      toFrame: WalkthroughFrame;
      fromCamera: CameraPose;
      toCamera: CameraPose;
    },
    pausedStepTransition: null as null | {
      remainingMs: number;
      targetStep: WalkthroughStepIndex;
      fromFrame: WalkthroughFrame;
      toFrame: WalkthroughFrame;
      fromCamera: CameraPose;
      toCamera: CameraPose;
    },
    camAnim: null as null | {
      startTime: number;
      duration: number;
      fromPos: THREE.Vector3;
      toPos: THREE.Vector3;
      fromTarget: THREE.Vector3;
      toTarget: THREE.Vector3;
    },
    isVisible: typeof document !== 'undefined' ? document.visibilityState !== 'hidden' : true,
    isIntersecting: false,
    disposed: false,
    width: initWidth,
    height: initHeight,
    orbitPhase: 0,
    needsRender: false,
    dampingFrames: 0,
    userHasOrbited: false,
  };

  let pointEntries: PointEntry[] = [];
  let activeVisiblePoints: ParetoPoint[] = [];
  let walkthroughAnchors: WalkthroughAnchors = selectWalkthroughAnchors([]);
  let walkthroughReplayFromPose: CameraPose | null = null;
  let lastEmittedWalkthroughKey = '';
  let hitMeshes: THREE.Mesh[] = [];
  let renderedPickMeshes: THREE.Object3D[] = [];
  const lingerTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const lingeringIds = new Set<string>();
  const lastLabelRects = new Map<string, ScreenRect>();
  let popoverEl: HTMLElement | null = null;
  let popoverTransform = '';
  let frontier: FrontierRidge | null = null;
  let frontierSummary: FrontierSummary | null = null;
  let frontierIds = new Set<string>();
  let frontierDirty = false;
  let frontierTipSegment = -1;
  let frontierTipW = 0;
  let frontierTipH = 0;
  let frontierTipDirty = true;
  let frontierTipTransform = '';
  let frontierHandleTransform = '';
  let frontierHandleShown = false;
  let frontierLeaderSig = '';
  let heroGuideLines: THREE.LineSegments | null = null;

  function emitState() {
    options.onStateChange?.({
      dataset: state.datasetKey,
      preset: state.activePreset,
      labelMode: state.labelMode,
      autoOrbit: state.autoOrbitEnabled,
      selectedPointId: state.pinnedId,
      hoveredPointId: state.hoveredId,
      popoverPointId: state.popoverPointId,
      frontierActive: Boolean(state.frontierHover ?? state.frontierPinned),
      walkthroughStep: state.walkthroughStep,
      walkthroughState: state.walkthroughState,
    });
  }

  function syncWalkthroughDomAndEmit(forceNotify = false) {
    root.dataset.walkthroughState = state.walkthroughState;
    root.dataset.walkthroughStep = String(state.walkthroughStep);
    const key = `${state.datasetKey}:${state.walkthroughStep}:${state.walkthroughState}:${state.walkthroughFocusId ?? ''}`;
    if (!forceNotify && key === lastEmittedWalkthroughKey) return;
    lastEmittedWalkthroughKey = key;
    const focusPoint = state.walkthroughFocusId
      ? activeVisiblePoints.find((p) => p.id === state.walkthroughFocusId) ?? null
      : null;
    options.onWalkthroughChange?.(state.walkthroughStep, state.walkthroughState, focusPoint);
    emitState();
  }

  function isAnchorEntry(e: PointEntry): boolean {
    return e.isHero || e.point.id === 'full_kv';
  }

  function isAnchorId(pointId: string): boolean {
    const entry = pointEntries.find((e) => e.point.id === pointId);
    return entry ? isAnchorEntry(entry) : false;
  }

  function clearLingerTimer(pointId: string) {
    const timer = lingerTimers.get(pointId);
    if (timer !== undefined) {
      clearTimeout(timer);
      lingerTimers.delete(pointId);
    }
    lingeringIds.delete(pointId);
  }

  function clearAllLingerTimers() {
    for (const timer of lingerTimers.values()) {
      clearTimeout(timer);
    }
    lingerTimers.clear();
    lingeringIds.clear();
  }

  function startLingerTimer(pointId: string) {
    if (state.disposed || state.labelMode !== 'hover') return;
    if (isAnchorId(pointId)) return;
    if (
      state.pinnedId === pointId ||
      state.popoverPointId === pointId ||
      state.canvasHoveredId === pointId ||
      state.labelHoveredId === pointId ||
      state.labelFocusedId === pointId
    ) {
      return;
    }
    clearLingerTimer(pointId);
    lingeringIds.add(pointId);
    const timer = setTimeout(() => {
      lingerTimers.delete(pointId);
      lingeringIds.delete(pointId);
      if (state.disposed) return;
      // Update overlay DOM directly with zero rAF burn; CSS handles the ~350ms fade-out.
      updateProjectedOverlays();
    }, LABEL_LINGER_MS);
    lingerTimers.set(pointId, timer);
  }

  function applyThemeToStage() {
    const paperTint = theme.background.clone().lerp(theme.ink, theme.isDark ? 0.08 : 0.045);
    const wallTint = theme.background.clone().lerp(theme.ink, theme.isDark ? 0.05 : 0.024);

    floorMat.color.copy(paperTint);
    wallSideMat.color.copy(wallTint);
    wallBackMat.color.copy(wallTint);

    floorSlabEdgeMat.color.copy(theme.ink);
    (floorGridLines.material as THREE.LineBasicMaterial).color.copy(theme.ink);
    (floorGridLines.material as THREE.LineBasicMaterial).opacity = theme.isDark ? 0.2 : 0.14;
    const tickOpacity = theme.isDark ? 0.58 : 0.5;
    for (const lines of [
      floorXTickLines,
      floorYRightTickLines,
      floorYLeftTickLines,
      zFrontLeftTickLines,
      zBackLeftTickLines,
    ]) {
      (lines.material as THREE.LineBasicMaterial).color.copy(theme.ink);
      (lines.material as THREE.LineBasicMaterial).opacity = tickOpacity;
    }
    (floorBorderLines.material as THREE.LineBasicMaterial).color.copy(theme.ink);
    (floorBorderLines.material as THREE.LineBasicMaterial).opacity = theme.isDark ? 0.5 : 0.4;
    (wallSideGrid.material as THREE.LineBasicMaterial).color.copy(theme.ink);
    (wallBackGrid.material as THREE.LineBasicMaterial).color.copy(theme.ink);
    (wallSideBorder.material as THREE.LineBasicMaterial).color.copy(theme.ink);
    (wallBackBorder.material as THREE.LineBasicMaterial).color.copy(theme.ink);

    hemiLight.color.setHex(theme.isDark ? 0xf3f6ff : 0xfffdf8);
    hemiLight.groundColor.copy(paperTint);
    hemiLight.intensity = theme.isDark ? 1.25 : 1.12;
    keyLight.intensity = theme.isDark ? 1.2 : 1.35;

    if (heroGuideLines) {
      (heroGuideLines.material as THREE.LineBasicMaterial).color.copy(theme.accent);
    }
    if (frontier) {
      frontier.applyTheme(theme.accent, theme.ink, theme.isDark);
      frontierDirty = true;
    }
    // Swatches in the frontier plate follow the paper too.
    frontierTipSegment = -1;
    syncFrontierUi();

    for (const entry of pointEntries) {
      const hex = resolvePointColor(entry.point, theme);
      const col = new THREE.Color(hex);
      for (const mat of entry.pillarMaterials) {
        mat.color.copy(col);
      }
      const outlineCol = entry.isHero
        ? theme.ink
        : col.clone().lerp(theme.isDark ? new THREE.Color(0x0b0c0e) : theme.ink, 0.35);
      for (const em of entry.edgeMaterials) {
        em.color.copy(outlineCol);
      }
      (entry.footPad.material as THREE.MeshBasicMaterial).color.copy(col);
      entry.swatchEl.style.background = hex;
      entry.leaderLine.setAttribute('stroke', entry.isHero ? theme.accentHex : hex);
    }
    updateCrosshair();
  }

  function clearDatasetScene() {
    clearAllLingerTimers();
    lastLabelRects.clear();
    state.canvasHoveredId = null;
    state.labelHoveredId = null;
    state.labelFocusedId = null;
    state.hoveredId = null;
    for (const entry of pointEntries) {
      entry.labelEl.remove();
      entry.leaderLine.remove();
    }
    pointEntries = [];
    hitMeshes = [];
    renderedPickMeshes = [];
    frontier = null;
    frontierSummary = null;
    frontierIds = new Set<string>();
    state.frontierHover = null;
    state.frontierPinned = null;
    state.frontierMix = 0;
    frontierTipSegment = -1;
    heroGuideLines = null;

    while (dataGroup.children.length > 0) {
      const child = dataGroup.children[0];
      dataGroup.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) {
          obj.dispose();
        }
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
    }
  }

  function updateCrosshair() {
    const walkthroughActiveId =
      state.walkthroughStep < 3 ? state.walkthroughFocusId : null;
    const activeId = state.hoveredId || state.pinnedId || walkthroughActiveId;
    const entry = pointEntries.find(
      (e) => e.point.id === activeId && e.pillarScale >= WALKTHROUGH_CALLOUT_SCALE_THRESHOLD,
    );
    for (const e of pointEntries) {
      const isSelected = e.point.id === activeId && e.pillarScale >= WALKTHROUGH_CALLOUT_SCALE_THRESHOLD;
      const isPinned = e.point.id === state.pinnedId;
      const isPopover = e.point.id === state.popoverPointId;
      e.labelEl.classList.toggle('is-active', isSelected);
      e.labelEl.classList.toggle('is-pinned', isPinned);
      e.labelEl.classList.toggle('is-popover-open', isPopover);
      e.labelEl.setAttribute('aria-pressed', String(isPinned));
      e.labelEl.setAttribute('aria-expanded', String(isPopover));
    }
    if (!entry) {
      floorCrosshair.visible = false;
      return;
    }
    const posArr = floorCrosshair.geometry.attributes.position.array as Float32Array;
    const yCh = 0.022;
    posArr[0] = entry.wx; posArr[1] = yCh; posArr[2] = STAGE_D / 2;
    posArr[3] = entry.wx; posArr[4] = yCh; posArr[5] = -STAGE_D / 2;
    posArr[6] = -STAGE_W / 2; posArr[7] = yCh; posArr[8] = entry.wz;
    posArr[9] = STAGE_W / 2; posArr[10] = yCh; posArr[11] = entry.wz;
    floorCrosshair.geometry.attributes.position.needsUpdate = true;
    chMat.color.set(resolvePointColor(entry.point, theme));
    floorCrosshair.visible = true;
  }

  function buildDatasetScene(datasetKey: string, initialMount = false) {
    clearDatasetScene();
    state.datasetKey = datasetKey;
    state.hoveredId = null;
    if (state.popoverPointId !== null) {
      state.popoverPointId = null;
      options.onPopoverChange?.(null, datasetKey);
    }

    const ds = data.datasets[datasetKey];
    const allPoints = ds.points || [];
    const points =
      hiddenPointIds.size > 0
        ? allPoints.filter((p) => !hiddenPointIds.has(p.id))
        : allPoints;
    activeVisiblePoints = points;
    walkthroughAnchors = selectWalkthroughAnchors(points);

    // Preserve an explicitly pinned method only if it exists in the new dataset; otherwise stay unpinned at rest.
    if (state.pinnedId && !points.some((p) => p.id === state.pinnedId)) {
      state.pinnedId = null;
    }

    // 1. Stepped Voxel Monolith Pillars + Cubic Voxel Heads
    // Resolve matched-cap floor collisions deterministically along X so pillars
    // sharing the exact same byte cap (e.g. 8.00x) stay individually clickable
    // without z-fighting while preserving exact data values in all readouts.
    const floorPositions = new Map<string, { wx: number; wz: number }>();
    const placed: { id: string; wx: number; wz: number }[] = [];
    const minSep = 0.56;
    const xMargin = STAGE_W / 2 - 0.35;
    const placementOrder = [...points].sort((a, b) => {
      const rank = (pt: ParetoPoint) => (pt.hero ? 0 : pt.group === 'oracle' ? 1 : 2);
      return rank(a) - rank(b) || b.agg - a.agg || b.retr - a.retr || a.id.localeCompare(b.id);
    });
    for (const pt of placementOrder) {
      const baseX = mapX(pt.comp);
      const baseZ = mapZ(pt.retr);
      let wx = baseX;
      const wz = baseZ;
      const collides = (cx: number, cz: number) =>
        placed.some((other) => Math.hypot(cx - other.wx, cz - other.wz) < minSep);
      if (collides(wx, wz)) {
        const candidates = [-0.46, 0.46, -0.92, 0.92, -1.38, 1.38, -1.84, 1.84];
        for (const dx of candidates) {
          const candX = clamp(baseX + dx, -xMargin, xMargin);
          if (!collides(candX, wz)) {
            wx = candX;
            break;
          }
        }
      }
      placed.push({ id: pt.id, wx, wz });
      floorPositions.set(pt.id, { wx, wz });
    }

    let heroPointPos: THREE.Vector3 | null = null;
    const voxelUnit = 0.28;

    for (let idx = 0; idx < points.length; idx++) {
      const p = points[idx];
      const pos = floorPositions.get(p.id);
      const wx = pos ? pos.wx : mapX(p.comp);
      const wz = pos ? pos.wz : mapZ(p.retr);
      const wy = Math.max(0.16, mapY(p.agg));
      const isHero = Boolean(p.hero);
      const isOracle = p.group === 'oracle';

      const colorHex = resolvePointColor(p, theme);
      const baseColor = new THREE.Color(colorHex);
      const outlineColor = isHero
        ? theme.ink.clone()
        : baseColor.clone().lerp(theme.ink, 0.35);

      const colWidth = isHero ? 0.23 : isOracle ? 0.19 : 0.145;
      const capSize = isHero ? 0.42 : isOracle ? 0.34 : 0.25;

      const pGroup = new THREE.Group();
      pGroup.position.set(wx, 0, wz);

      // Architectural square voxel footprint pad on drafting floor
      const padSize = colWidth * 2.15;
      const footGeo = new THREE.BoxGeometry(padSize, 0.025, padSize);
      const footMat = new THREE.MeshBasicMaterial({
        color: baseColor,
        transparent: true,
        opacity: isHero ? 0.34 : 0.22,
      });
      const footPad = new THREE.Mesh(footGeo, footMat);
      footPad.position.y = 0.014;
      pGroup.add(footPad);

      const pillarMaterials: THREE.MeshStandardMaterial[] = [];
      const edgeMaterials: THREE.LineBasicMaterial[] = [];

      // Stepped voxel monolith column: discrete architectural voxel blocks stacked cleanly.
      // Batched into 1 InstancedMesh + 1 merged LineSegments per pillar to cut draw calls ~10x.
      const columnGroup = new THREE.Group();
      const bodyHeight = Math.max(0.08, wy - capSize * 0.5);
      const segCount = Math.max(1, Math.min(26, Math.round(bodyHeight / voxelUnit)));
      const segGap = segCount > 1 ? 0.024 : 0;
      const segHeight = Math.max(0.04, (bodyHeight - segGap * (segCount - 1)) / segCount);

      const segGeo = new THREE.BoxGeometry(colWidth, segHeight, colWidth);
      const segEdgeGeo = new THREE.EdgesGeometry(segGeo);
      const colMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.78,
        metalness: 0.04,
        transparent: true,
        opacity: 1,
      });
      const colEdgeMat = new THREE.LineBasicMaterial({
        color: outlineColor,
        transparent: true,
        opacity: isHero ? 0.55 : 0.32,
      });
      colEdgeMat.userData.baseOpacity = isHero ? 0.55 : 0.32;
      pillarMaterials.push(colMat);
      edgeMaterials.push(colEdgeMat);

      const colInstanced = new THREE.InstancedMesh(segGeo, colMat, segCount);
      colInstanced.userData.pointId = p.id;
      colInstanced.castShadow = false;
      colInstanced.receiveShadow = false;
      renderedPickMeshes.push(colInstanced);
      const segMatrix = new THREE.Matrix4();

      const baseEdgePos = segEdgeGeo.attributes.position.array as Float32Array;
      const edgeStride = baseEdgePos.length;
      const seamIndices: number[] = [];
      for (let s = 0; s < segCount; s++) {
        const cy = s * (segHeight + segGap) + segHeight / 2;
        segMatrix.makeTranslation(0, cy, 0);
        colInstanced.setMatrixAt(s, segMatrix);
        if (s === 0 || s === segCount - 1 || s % 2 === 0) {
          seamIndices.push(s);
        }
      }
      colInstanced.instanceMatrix.needsUpdate = true;
      columnGroup.add(colInstanced);

      if (seamIndices.length > 0) {
        const mergedPositions = new Float32Array(seamIndices.length * edgeStride);
        for (let k = 0; k < seamIndices.length; k++) {
          const s = seamIndices[k];
          const cy = s * (segHeight + segGap) + segHeight / 2;
          const offset = k * edgeStride;
          for (let j = 0; j < edgeStride; j += 3) {
            mergedPositions[offset + j] = baseEdgePos[j];
            mergedPositions[offset + j + 1] = baseEdgePos[j + 1] + cy;
            mergedPositions[offset + j + 2] = baseEdgePos[j + 2];
          }
        }
        const mergedEdgeGeo = new THREE.BufferGeometry();
        mergedEdgeGeo.setAttribute('position', new THREE.BufferAttribute(mergedPositions, 3));
        columnGroup.add(new THREE.LineSegments(mergedEdgeGeo, colEdgeMat));
      }
      segEdgeGeo.dispose();
      pGroup.add(columnGroup);

      // Crisp cubic voxel cap at exact data vertex
      const capGroup = new THREE.Group();
      capGroup.position.y = wy;

      const capGeo = new THREE.BoxGeometry(capSize, capSize, capSize);
      const capMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.62,
        metalness: 0.05,
        transparent: true,
        opacity: 1,
      });
      pillarMaterials.push(capMat);
      const capMesh = new THREE.Mesh(capGeo, capMat);
      capMesh.userData.pointId = p.id;
      capMesh.castShadow = false;
      capMesh.receiveShadow = false;
      capGroup.add(capMesh);
      renderedPickMeshes.push(capMesh);

      const capEdgeMat = new THREE.LineBasicMaterial({
        color: outlineColor,
        transparent: true,
        opacity: isHero ? 0.85 : 0.58,
      });
      capEdgeMat.userData.baseOpacity = isHero ? 0.85 : 0.58;
      edgeMaterials.push(capEdgeMat);
      capGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(capGeo), capEdgeMat));

      // Hero architectural outer registration wireframe cube (crisp drafting mark, zero glow)
      if (isHero) {
        const cageGeo = new THREE.BoxGeometry(capSize * 1.44, capSize * 1.44, capSize * 1.44);
        const cageMat = new THREE.LineBasicMaterial({
          color: theme.accent,
          transparent: true,
          opacity: 0.72,
        });
        cageMat.userData.baseOpacity = 0.72;
        edgeMaterials.push(cageMat);
        capGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(cageGeo), cageMat));
        heroPointPos = new THREE.Vector3(wx, wy, wz);
      }

      pGroup.add(capGroup);

      // Invisible generous picking collider box (reliable across Hero, Top-Down, Side, Front)
      const hitW = Math.max(0.62, capSize * 1.9);
      const hitH = Math.max(0.62, wy + capSize * 0.85);
      const hitGeo = new THREE.BoxGeometry(hitW, hitH, hitW);
      hitGeo.translate(0, hitH / 2, 0);
      const hitMesh = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
      hitMesh.userData.pointId = p.id;
      pGroup.add(hitMesh);
      hitMeshes.push(hitMesh);

      dataGroup.add(pGroup);

      // Projected 2D drafting callout (semantic button so keyboard + click work cleanly)
      const isAnchor = isHero || p.id === 'full_kv';
      const initiallyVisible =
        state.labelMode === 'all' ||
        (state.labelMode === 'hover' && (isAnchor || p.id === state.pinnedId));

      const labelEl = document.createElement('button');
      labelEl.type = 'button';
      labelEl.className = 'p3d-label' + (isHero ? ' is-hero' : isOracle ? ' is-oracle' : '');
      labelEl.dataset.pointId = p.id;
      labelEl.dataset.shown = initiallyVisible ? 'true' : 'false';
      labelEl.setAttribute('aria-pressed', String(p.id === state.pinnedId));
      labelEl.setAttribute('aria-expanded', 'false');
      labelEl.setAttribute('title', `Open ${p.name} details`);

      const rowEl = document.createElement('span');
      rowEl.className = 'p3d-label-row';
      const swatchEl = document.createElement('span');
      swatchEl.className = 'p3d-label-swatch';
      swatchEl.style.background = colorHex;
      const nameEl = document.createElement('span');
      nameEl.className = 'p3d-label-name';
      nameEl.textContent = isHero ? p.name : isOracle ? p.name : shortPointName(p);
      const cueEl = document.createElement('span');
      cueEl.className = 'p3d-label-cue';
      cueEl.setAttribute('aria-hidden', 'true');
      cueEl.textContent = 'View in table';
      rowEl.append(swatchEl, nameEl, cueEl);

      const metaEl = document.createElement('span');
      metaEl.className = 'p3d-label-meta';
      if (isHero || isOracle) {
        metaEl.textContent = `${p.comp.toFixed(2)}× · ${p.retr.toFixed(1)}% R · ${p.agg.toFixed(1)}% A`;
      } else {
        metaEl.textContent = `${p.comp.toFixed(2)}× · ${p.retr.toFixed(1)}% · ${p.agg.toFixed(1)}%`;
      }
      labelEl.append(rowEl, metaEl);

      labelEl.addEventListener('pointerenter', () => setLabelHovered(p.id));
      labelEl.addEventListener('pointerleave', () => {
        if (state.labelHoveredId === p.id) setLabelHovered(null);
      });
      labelEl.addEventListener('focus', () => {
        state.labelFocusedId = p.id;
        clearLingerTimer(p.id);
      });
      labelEl.addEventListener('blur', () => {
        if (state.labelFocusedId === p.id) {
          state.labelFocusedId = null;
          startLingerTimer(p.id);
        }
      });
        labelEl.addEventListener('click', (e) => {
        e.stopPropagation();
        clearLingerTimer(p.id);
        dismissFrontier();
        if (state.walkthroughPlaying || state.walkthroughStepTransition || state.walkthroughState === 'idle') {
          settleWalkthroughForInteraction(false);
        }
        if (state.popoverPointId === p.id) {
          closePopover();
        } else {
          selectPoint(p.id);
          openPopover(p.id);
        }
      });
      if (!initiallyVisible) {
        labelEl.style.opacity = '0';
        labelEl.style.pointerEvents = 'none';
        labelEl.tabIndex = -1;
        labelEl.setAttribute('aria-hidden', 'true');
      }
      overlay.appendChild(labelEl);

      // Crisp drafting leader line
      const leaderLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      leaderLine.setAttribute('stroke', isHero ? theme.accentHex : colorHex);
      leaderLine.setAttribute('stroke-width', isHero ? '1.5' : '1');
      leaderLine.setAttribute('stroke-opacity', isHero ? '0.85' : '0.45');
      if (!isHero) leaderLine.setAttribute('stroke-dasharray', '2 2');
      leaderLine.dataset.shown = initiallyVisible ? 'true' : 'false';
      if (!initiallyVisible) leaderLine.setAttribute('opacity', '0');
      leaderSvg.appendChild(leaderLine);

      pointEntries.push({
        idx,
        point: p,
        group: pGroup,
        columnGroup,
        capGroup,
        footPad,
        hitMesh,
        labelEl,
        leaderLine,
        wx,
        wz,
        targetHeight: wy,
        colWidth,
        capSize,
        isHero,
        isOracle,
        hoverMix: 0,
        pillarScale: 1,
        capScale: 1,
        pillarOpacity: 1,
        footPadMix: 1,
        pillarMaterials,
        edgeMaterials,
        swatchEl,
        cachedW: 0,
        cachedH: 0,
        lastOpacity: initiallyVisible ? '' : '0',
        lastTransform: '',
        lastZIndex: '',
        lastVisible: initiallyVisible,
        lastLine: initiallyVisible ? '' : 'hidden',
        lastCapX: Number.NaN,
        lastCapY: Number.NaN,
      });
    }

    // 2. Dashed architectural projection guides from Hero to the left side wall (-X) and back wall (-Z)
    if (heroPointPos) {
      const guidePts: number[] = [];
      const steps = 24;
      for (let i = 0; i < steps; i += 2) {
        const t0 = i / steps;
        const t1 = Math.min(1, (i + 0.65) / steps);
        guidePts.push(
          THREE.MathUtils.lerp(heroPointPos.x, -STAGE_W / 2 + 0.02, t0),
          heroPointPos.y,
          heroPointPos.z,
          THREE.MathUtils.lerp(heroPointPos.x, -STAGE_W / 2 + 0.02, t1),
          heroPointPos.y,
          heroPointPos.z,
        );
        guidePts.push(
          heroPointPos.x,
          heroPointPos.y,
          THREE.MathUtils.lerp(heroPointPos.z, -STAGE_D / 2 + 0.02, t0),
          heroPointPos.x,
          heroPointPos.y,
          THREE.MathUtils.lerp(heroPointPos.z, -STAGE_D / 2 + 0.02, t1),
        );
      }
      heroGuideLines = createLineSegments(guidePts, theme.accent, 0.45);
      dataGroup.add(heroGuideLines);
    }

    // 3. 3D Pareto frontier ridge: a continuous beam through the exact cap centre of every
    // non-dominated pillar, ordered by compression, with a collar around each of those caps.
    frontierSummary = describeFrontier(points);
    frontierIds = new Set(frontierSummary.methods.map((m) => m.id));
    const ridgeVertices = frontierSummary.methods.flatMap((method) => {
      const entry = pointEntries.find((e) => e.point.id === method.id);
      return entry
        ? [
            {
              pos: new THREE.Vector3(entry.wx, entry.targetHeight, entry.wz),
              collarHalf: entry.capSize * 0.95,
            },
          ]
        : [];
    });
    if (ridgeVertices.length >= 2) {
      frontier = createFrontierRidge(ridgeVertices);
      frontier.setThickness(frontierThickness());
      frontier.applyTheme(theme.accent, theme.ink, theme.isDark);
      dataGroup.add(frontier.group);
    }
    frontierHandleEl.setAttribute(
      'aria-label',
      `3D Pareto frontier, ${frontierSummary.countLabel}. Show details.`,
    );
    syncFrontierUi();

    overlayMetricsDirty = true;
    shadowDirty = true;

    const startAsIdleBeat0 = initialMount && autoWalkthroughEnabled && !prefersReducedMotion;
    if (startAsIdleBeat0) {
      state.walkthroughPlaying = false;
      state.walkthroughStepTransition = null;
      state.pausedStepTransition = null;
      walkthroughReplayFromPose = null;
      state.walkthroughTimeSec = 0;
      state.walkthroughStep = 0;
      state.walkthroughState = 'idle';
      const initialFrame = evaluateWalkthroughFrame(0, points);
      state.walkthroughFocusId = initialFrame.focusPointId;
      applyWalkthroughFrameToScene(initialFrame);
      const beat0Pose = computeWalkthroughCameraPose(0, state.width / Math.max(1, state.height));
      camera.position.copy(beat0Pose.pos);
      controls.target.copy(beat0Pose.target);
      controls.update();
      controls.update();
    } else {
      hasAutoWalkthroughStarted = true;
      state.walkthroughPlaying = false;
      state.walkthroughStepTransition = null;
      state.pausedStepTransition = null;
      walkthroughReplayFromPose = null;
      state.walkthroughTimeSec = WALKTHROUGH_TOTAL_SEC;
      state.walkthroughStep = 3;
      state.walkthroughState = prefersReducedMotion ? 'reduced' : 'settled';
      state.walkthroughFocusId = null;
      const settledFrame = evaluateSettledBeatFrame(3, points);
      applyWalkthroughFrameToScene(settledFrame);
      if (initialMount) {
        const heroPose = computeCameraPreset(state.activePreset, state.width / Math.max(1, state.height));
        camera.position.copy(heroPose.pos);
        controls.target.copy(heroPose.target);
        controls.update();
        controls.update();
      }
    }

    updateCrosshair();
    syncWalkthroughDomAndEmit(true);
    if (!initialMount) {
      if (prefersReducedMotion) {
        renderNowSync();
      } else {
        scheduleRender();
      }
    }
  }

  function captureCurrentWalkthroughFrame(): WalkthroughFrame {
    const pillarScales = new Map<string, number>();
    const capScales = new Map<string, number>();
    const pillarOpacities = new Map<string, number>();
    const footPadMix = new Map<string, number>();
    for (const e of pointEntries) {
      pillarScales.set(e.point.id, e.pillarScale);
      capScales.set(e.point.id, e.capScale);
      pillarOpacities.set(e.point.id, e.pillarOpacity);
      footPadMix.set(e.point.id, e.footPadMix);
    }
    return {
      step: state.walkthroughStep,
      pillarScales,
      capScales,
      pillarOpacities,
      footPadMix,
      heroGuidesOpacity: state.heroGuidesOpacity,
      frontierReveal: state.frontierReveal,
      frontierPulse: state.frontierPulse,
      focusPointId: state.walkthroughFocusId,
    };
  }

  function applyWalkthroughFrameToScene(frame: WalkthroughFrame) {
    let geometryChanged = false;
    for (let i = 0; i < pointEntries.length; i++) {
      const e = pointEntries[i];
      const nextScale = frame.pillarScales.get(e.point.id) ?? RETRACTED_PILLAR_SCALE;
      const nextCap = frame.capScales.get(e.point.id) ?? RETRACTED_PILLAR_SCALE;
      const nextOpacity = frame.pillarOpacities.get(e.point.id) ?? 1;
      const nextPad = frame.footPadMix.get(e.point.id) ?? 0;
      if (
        Math.abs(e.pillarScale - nextScale) > 1e-4 ||
        Math.abs(e.capScale - nextCap) > 1e-4 ||
        Math.abs(e.pillarOpacity - nextOpacity) > 1e-4 ||
        Math.abs(e.footPadMix - nextPad) > 1e-4
      ) {
        geometryChanged = true;
      }
      e.pillarScale = nextScale;
      e.capScale = nextCap;
      e.pillarOpacity = nextOpacity;
      e.footPadMix = nextPad;

      // Hide unrisen pillars completely until their beat starts so no stray cubes sit on the floor.
      const isUnrisen = nextScale <= RETRACTED_PILLAR_SCALE + 1e-4 && nextPad <= 1e-4;
      e.group.visible = !isUnrisen;

      e.columnGroup.scale.set(1, nextScale, 1);
      e.hitMesh.scale.set(1, Math.max(0.02, nextScale), 1);
      e.capGroup.position.y = e.targetHeight * nextScale;
      const hoverLift = nextScale >= 0.99 ? 1 + e.hoverMix * 0.18 : 1;
      e.capGroup.scale.setScalar(nextCap * hoverLift);

      for (const mat of e.pillarMaterials) {
        mat.opacity = nextOpacity;
      }
      for (const edgeMat of e.edgeMaterials) {
        const baseOp =
          typeof edgeMat.userData.baseOpacity === 'number'
            ? edgeMat.userData.baseOpacity
            : edgeMat.opacity;
        edgeMat.opacity = baseOp * nextOpacity;
      }

      const baseFootOp = e.isHero ? 0.34 : 0.22;
      const footHover = nextScale >= 0.99 ? e.hoverMix * 0.36 : 0;
      (e.footPad.material as THREE.MeshBasicMaterial).opacity =
        (RETRACTED_FOOTPAD_OPACITY + (baseFootOp - RETRACTED_FOOTPAD_OPACITY) * nextPad + footHover) *
        nextOpacity;
    }

    state.heroGuidesOpacity = frame.heroGuidesOpacity;
    if (heroGuideLines) {
      heroGuideLines.visible = frame.heroGuidesOpacity > 0.005;
      (heroGuideLines.material as THREE.LineBasicMaterial).opacity = frame.heroGuidesOpacity;
    }

    if (
      Math.abs(state.frontierReveal - frame.frontierReveal) > 1e-4 ||
      Math.abs(state.frontierPulse - frame.frontierPulse) > 1e-4
    ) {
      geometryChanged = true;
    }
    state.frontierReveal = frame.frontierReveal;
    state.frontierPulse = frame.frontierPulse;
    if (frontier) {
      frontier.update(state.frontierReveal, Math.max(state.frontierMix, state.frontierPulse));
      frontierDirty = false;
    }

    if (geometryChanged) {
      shadowDirty = true;
    }
  }

  function settleWalkthroughForInteraction(snapCameraToHero: boolean) {
    hasAutoWalkthroughStarted = true;
    const wasNonSettled =
      state.walkthroughPlaying ||
      state.walkthroughStepTransition !== null ||
      state.pausedStepTransition !== null ||
      state.walkthroughStep !== 3 ||
      state.walkthroughState === 'idle' ||
      state.walkthroughState === 'paused';
    state.walkthroughPlaying = false;
    state.walkthroughStepTransition = null;
    state.pausedStepTransition = null;
    walkthroughReplayFromPose = null;
    state.walkthroughTimeSec = WALKTHROUGH_TOTAL_SEC;
    state.walkthroughStep = 3;
    state.walkthroughState = prefersReducedMotion ? 'reduced' : 'settled';
    state.walkthroughFocusId = null;

    if (wasNonSettled) {
      applyWalkthroughFrameToScene(evaluateSettledBeatFrame(3, activeVisiblePoints));
    }
    if (snapCameraToHero) {
      const heroPose = computeCameraPreset('hero', state.width / Math.max(1, state.height));
      camera.position.copy(heroPose.pos);
      controls.target.copy(heroPose.target);
      controls.update();
    }
    updateCrosshair();
    syncWalkthroughDomAndEmit();
  }

  function playWalkthrough() {
    if (state.disposed) return;
    if (prefersReducedMotion) {
      const nextStep: WalkthroughStepIndex =
        state.walkthroughStep === 3 ? 0 : ((state.walkthroughStep + 1) as WalkthroughStepIndex);
      setWalkthroughStep(nextStep, false);
      return;
    }

    hasAutoWalkthroughStarted = true;
    state.camAnim = null;
    state.autoOrbitEnabled = false;
    state.activePreset = 'hero';
    state.userHasOrbited = false;
    closePopover();
    dismissFrontier();
    if (state.pinnedId !== null) {
      state.pinnedId = null;
      options.onSelect?.(null, state.datasetKey);
    }
    state.canvasHoveredId = null;
    state.labelHoveredId = null;
    if (state.hoveredId !== null) {
      state.hoveredId = null;
      options.onHover?.(null, state.datasetKey);
    }

    // Resume an interrupted manual step transition without skipping it.
    if (state.walkthroughState === 'paused' && state.pausedStepTransition) {
      const pausedTr = state.pausedStepTransition;
      state.pausedStepTransition = null;
      state.walkthroughStep = pausedTr.targetStep;
      state.walkthroughFocusId = pausedTr.toFrame.focusPointId;
      state.walkthroughState = 'playing';
      state.walkthroughStepTransition = {
        startTime: performance.now(),
        duration: Math.max(16, pausedTr.remainingMs),
        targetStep: pausedTr.targetStep,
        fromFrame: pausedTr.fromFrame,
        toFrame: pausedTr.toFrame,
        fromCamera: pausedTr.fromCamera,
        toCamera: pausedTr.toCamera,
      };
      updateCrosshair();
      syncWalkthroughDomAndEmit(true);
      scheduleRender();
      return;
    }

    state.walkthroughStepTransition = null;
    const canResumePaused =
      state.walkthroughState === 'paused' &&
      (state.walkthroughStep < 3 || state.walkthroughTimeSec < WALKTHROUGH_TOTAL_SEC - 1e-4);
    if (canResumePaused) {
      if (
        state.walkthroughStep < 3 &&
        state.walkthroughTimeSec >= WALKTHROUGH_BEAT_SETTLE_TIMES[state.walkthroughStep] - 0.02
      ) {
        state.walkthroughTimeSec = WALKTHROUGH_BEAT_STARTS[state.walkthroughStep + 1];
      }
      walkthroughReplayFromPose = null;
      state.walkthroughPlaying = true;
      state.walkthroughState = 'playing';
      const resumeFrame = evaluateWalkthroughFrame(state.walkthroughTimeSec, activeVisiblePoints);
      state.walkthroughStep = resumeFrame.step;
      state.walkthroughFocusId = resumeFrame.focusPointId;
      applyWalkthroughFrameToScene(resumeFrame);
      updateCrosshair();
      syncWalkthroughDomAndEmit(true);
      scheduleRender();
      return;
    }

    // Fresh Replay from Beat 0 (0.0s -> 8.8s)
    walkthroughReplayFromPose =
      state.walkthroughState === 'settled'
        ? { pos: camera.position.clone(), target: controls.target.clone() }
        : null;
    state.walkthroughTimeSec = 0;
    const frame0 = evaluateWalkthroughFrame(0, activeVisiblePoints);
    applyWalkthroughFrameToScene(frame0);
    if (!walkthroughReplayFromPose) {
      const pose0 = computeWalkthroughCameraPose(0, state.width / Math.max(1, state.height));
      camera.position.copy(pose0.pos);
      controls.target.copy(pose0.target);
      controls.update();
    }
    state.walkthroughPlaying = true;
    state.walkthroughStep = 0;
    state.walkthroughState = 'playing';
    state.walkthroughFocusId = frame0.focusPointId;
    updateCrosshair();
    syncWalkthroughDomAndEmit(true);
    scheduleRender();
  }

  function pauseWalkthrough() {
    if (state.disposed) return;
    let completedTransitionToSettled = false;
    if (state.walkthroughStepTransition) {
      const tr = state.walkthroughStepTransition;
      const elapsed = Math.max(0, performance.now() - tr.startTime);
      const remainingMs = Math.max(0, tr.duration - elapsed);
      if (remainingMs > 0) {
        state.pausedStepTransition = {
          remainingMs,
          targetStep: tr.targetStep,
          fromFrame: captureCurrentWalkthroughFrame(),
          toFrame: tr.toFrame,
          fromCamera: { pos: camera.position.clone(), target: controls.target.clone() },
          toCamera: tr.toCamera,
        };
      } else {
        // Transition reached 100% before the next rAF; complete it cleanly instead of skipping.
        state.pausedStepTransition = null;
        applyWalkthroughFrameToScene(tr.toFrame);
        camera.position.copy(tr.toCamera.pos);
        controls.target.copy(tr.toCamera.target);
        controls.update();
        controls.update();
        state.walkthroughStep = tr.targetStep;
        state.walkthroughFocusId = tr.toFrame.focusPointId;
        completedTransitionToSettled = tr.targetStep === 3;
      }
    }
    state.walkthroughPlaying = false;
    state.walkthroughStepTransition = null;
    walkthroughReplayFromPose = null;
    state.camAnim = null;
    state.dampingFrames = 0;
    cancelPendingRaf();
    state.walkthroughState = prefersReducedMotion
      ? 'reduced'
      : completedTransitionToSettled
        ? 'settled'
        : 'paused';
    updateCrosshair();
    syncWalkthroughDomAndEmit(true);
    renderNowSync();
  }

  function setWalkthroughStep(step: WalkthroughStepIndex, animate = true) {
    if (state.disposed) return;
    hasAutoWalkthroughStarted = true;
    state.walkthroughPlaying = false;
    state.pausedStepTransition = null;
    state.camAnim = null;
    state.autoOrbitEnabled = false;
    state.activePreset = 'hero';
    state.userHasOrbited = false;
    walkthroughReplayFromPose = null;
    closePopover();
    dismissFrontier();
    if (state.pinnedId !== null) {
      state.pinnedId = null;
      options.onSelect?.(null, state.datasetKey);
    }

    const targetFrame = evaluateSettledBeatFrame(step, activeVisiblePoints);
    const aspect = state.width / Math.max(1, state.height);
    const targetCamera = computeWalkthroughCameraPose(step, aspect);
    state.walkthroughTimeSec = WALKTHROUGH_BEAT_SETTLE_TIMES[step];

    if (!animate || prefersReducedMotion) {
      state.walkthroughStepTransition = null;
      state.dampingFrames = 0;
      cancelPendingRaf();
      applyWalkthroughFrameToScene(targetFrame);
      camera.position.copy(targetCamera.pos);
      controls.target.copy(targetCamera.target);
      controls.update();
      controls.update();
      state.walkthroughStep = step;
      state.walkthroughState = prefersReducedMotion ? 'reduced' : step === 3 ? 'settled' : 'paused';
      state.walkthroughFocusId = targetFrame.focusPointId;
      updateCrosshair();
      syncWalkthroughDomAndEmit(true);
      renderNowSync();
      return;
    }

    const fromFrame = captureCurrentWalkthroughFrame();
    const fromCamera: CameraPose = {
      pos: camera.position.clone(),
      target: controls.target.clone(),
    };
    state.walkthroughStep = step;
    state.walkthroughFocusId = targetFrame.focusPointId;
    state.walkthroughState = 'playing';
    state.walkthroughStepTransition = {
      startTime: performance.now(),
      duration: WALKTHROUGH_STEP_TRANSITION_MS,
      targetStep: step,
      fromFrame,
      toFrame: targetFrame,
      fromCamera,
      toCamera: targetCamera,
    };
    updateCrosshair();
    syncWalkthroughDomAndEmit(true);
    scheduleRender();
  }

  function frontierThickness(): number {
    // Phones sit further from the stage, so the beam is drawn a little heavier to stay legible.
    return state.width < 640 ? 1.45 : 1;
  }

  function activeFrontier(): FrontierPick | null {
    return state.frontierHover ?? state.frontierPinned;
  }

  function syncHoverCursor() {
    canvasWrap.classList.toggle(
      'p3d-hovering',
      Boolean(state.hoveredId) || Boolean(state.frontierHover),
    );
  }

  // Brings the plate, handle, and curtain in line with the frontier hover / pin state. The
  // plate always holds the active dataset's frontier, even while closed, because the handle
  // points assistive tech at it through aria-describedby.
  function syncFrontierUi() {
    const active = frontier && frontierSummary ? activeFrontier() : null;
    if (!frontier || !frontierSummary) {
      if (frontierTipSegment !== -1 || frontierTipEl.childElementCount > 0) {
        frontierTipEl.replaceChildren();
        frontierTipSegment = -1;
      }
    } else {
      const segment = active
        ? active.segment
        : frontierTipSegment >= 0
          ? frontierTipSegment
          : frontier.midpoint.segment;
      if (frontierTipSegment !== segment) {
        renderFrontierTip(frontierTipEl, frontierSummary, segment, (p) =>
          resolvePointColor(p, theme),
        );
        frontier.setActiveSegment(segment);
        frontierTipSegment = segment;
        frontierTipDirty = true;
      }
    }
    const open = active ? 'true' : 'false';
    if (frontierTipEl.dataset.open !== open) frontierTipEl.dataset.open = open;
    frontierHandleEl.classList.toggle('is-active', Boolean(active));
    frontierHandleEl.setAttribute('aria-expanded', String(Boolean(state.frontierPinned)));
    syncHoverCursor();
  }

  function openPopover(pointId: string) {
    const ds = data.datasets[state.datasetKey];
    const pt = ds.points.find((p) => p.id === pointId) ?? null;
    if (!pt) return;
    clearLingerTimer(pointId);
    dismissFrontier();
    if (state.popoverPointId === pointId) return;
    state.popoverPointId = pointId;
    popoverTransform = '';
    updateCrosshair();
    options.onPopoverChange?.(pt, state.datasetKey);
    emitState();
    scheduleRender();
  }

  function focusPointLabel(pointId: string) {
    const entry = pointEntries.find((e) => e.point.id === pointId);
    if (!entry) return;
    if (entry.lastVisible && entry.labelEl.tabIndex >= 0 && entry.labelEl.getAttribute('aria-hidden') !== 'true') {
      entry.labelEl.focus({ preventScroll: true });
    }
  }

  function closePopover() {
    if (state.popoverPointId === null) return;
    const prevId = state.popoverPointId;
    state.popoverPointId = null;
    popoverTransform = '';
    updateCrosshair();
    options.onPopoverChange?.(null, state.datasetKey);
    emitState();
    if (state.labelMode === 'hover' && state.pinnedId !== prevId) {
      startLingerTimer(prevId);
    }
    updateProjectedOverlays();
  }

  function setFrontierHover(pick: FrontierPick | null) {
    if (!pick && !state.frontierHover) return;
    if (pick && state.popoverPointId !== null) closePopover();
    state.frontierHover = pick;
    if (pick) pauseAutoOrbit(5500);
    syncFrontierUi();
    emitState();
    scheduleRender();
  }

  function setFrontierPinned(pick: FrontierPick | null) {
    if (!pick && !state.frontierPinned) return;
    if (pick && state.popoverPointId !== null) closePopover();
    state.frontierPinned = pick;
    if (pick) pauseAutoOrbit(9000);
    syncFrontierUi();
    emitState();
    scheduleRender();
  }

  function dismissFrontier() {
    setFrontierHover(null);
    setFrontierPinned(null);
  }

  function syncHoverState(prevCanvasId: string | null, prevLabelId: string | null) {
    const nextHovered = state.labelHoveredId ?? state.canvasHoveredId;

    if (state.canvasHoveredId) clearLingerTimer(state.canvasHoveredId);
    if (state.labelHoveredId) clearLingerTimer(state.labelHoveredId);

    if (
      prevCanvasId &&
      prevCanvasId !== state.canvasHoveredId &&
      prevCanvasId !== state.labelHoveredId
    ) {
      startLingerTimer(prevCanvasId);
    }
    if (
      prevLabelId &&
      prevLabelId !== state.labelHoveredId &&
      prevLabelId !== state.canvasHoveredId
    ) {
      startLingerTimer(prevLabelId);
    }

    if (state.hoveredId === nextHovered) return;
    state.hoveredId = nextHovered;
    syncHoverCursor();
    if (nextHovered) pauseAutoOrbit(5500);
    updateCrosshair();
    const ds = data.datasets[state.datasetKey];
    const pt = nextHovered ? ds.points.find((p) => p.id === nextHovered) ?? null : null;
    options.onHover?.(pt, state.datasetKey);
    emitState();
    scheduleRender();
  }

  function setCanvasHovered(pointId: string | null) {
    if (state.canvasHoveredId === pointId) return;
    const prev = state.canvasHoveredId;
    state.canvasHoveredId = pointId;
    syncHoverState(prev, state.labelHoveredId);
  }

  function setLabelHovered(pointId: string | null) {
    if (state.labelHoveredId === pointId) return;
    const prev = state.labelHoveredId;
    state.labelHoveredId = pointId;
    syncHoverState(state.canvasHoveredId, prev);
  }

  function selectPoint(pointId: string | null) {
    if (
      pointId !== null &&
      (state.walkthroughPlaying ||
        state.walkthroughStepTransition ||
        state.pausedStepTransition ||
        state.walkthroughStep < 3 ||
        state.walkthroughState === 'idle' ||
        state.walkthroughState === 'paused')
    ) {
      settleWalkthroughForInteraction(false);
    }
    const ds = data.datasets[state.datasetKey];
    const resolved = pointId && ds.points.some((p) => p.id === pointId) ? pointId : null;
    const prevPinned = state.pinnedId;
    state.pinnedId = resolved;
    if (resolved) {
      clearLingerTimer(resolved);
      pauseAutoOrbit(9000);
    }
    if (prevPinned && prevPinned !== resolved) {
      clearLingerTimer(prevPinned);
    }
    updateCrosshair();
    const pt = resolved ? ds.points.find((p) => p.id === resolved) ?? null : null;
    options.onSelect?.(pt, state.datasetKey);
    emitState();
    if (prefersReducedMotion) {
      renderNowSync();
    } else {
      scheduleRender();
    }
  }

  function pauseAutoOrbit(ms = 6000) {
    state.autoOrbitPausedUntil = performance.now() + ms;
  }

  function setCameraPreset(preset: CameraPreset, animate = true) {
    settleWalkthroughForInteraction(false);
    state.activePreset = preset;
    state.userHasOrbited = false;
    const goal = computeCameraPreset(preset, state.width / Math.max(1, state.height));
    pauseAutoOrbit(7000);

    if (!animate || prefersReducedMotion) {
      state.camAnim = null;
      camera.position.copy(goal.pos);
      controls.target.copy(goal.target);
      controls.update();
      controls.update();
      emitState();
      if (prefersReducedMotion) {
        renderNowSync();
      } else {
        scheduleRender();
      }
      return;
    }

    state.camAnim = {
      startTime: performance.now(),
      duration: 540,
      fromPos: camera.position.clone(),
      toPos: goal.pos,
      fromTarget: controls.target.clone(),
      toTarget: goal.target,
    };
    emitState();
    scheduleRender();
  }

  function setLabelMode(mode: LabelMode) {
    state.labelMode = mode;
    if (mode !== 'hover') {
      clearAllLingerTimers();
    }
    if (mode === 'off') {
      closePopover();
    }
    emitState();
    if (prefersReducedMotion) {
      renderNowSync();
    } else {
      scheduleRender();
    }
  }

  function setAutoOrbit(enabled: boolean) {
    if (enabled) {
      settleWalkthroughForInteraction(false);
    }
    state.autoOrbitEnabled = Boolean(enabled) && !prefersReducedMotion;
    if (state.autoOrbitEnabled) state.autoOrbitPausedUntil = 0;
    emitState();
    if (!prefersReducedMotion) {
      scheduleRender();
    }
  }

  function resetView() {
    clearAllLingerTimers();
    state.canvasHoveredId = null;
    state.labelHoveredId = null;
    state.labelFocusedId = null;
    state.hoveredId = null;
    state.pinnedId = null;
    closePopover();
    dismissFrontier();
    state.autoOrbitEnabled = false;
    state.labelMode = 'hover';
    settleWalkthroughForInteraction(false);
    setCameraPreset('hero', !prefersReducedMotion);
    updateCrosshair();
    options.onHover?.(null, state.datasetKey);
    options.onSelect?.(null, state.datasetKey);
    emitState();
  }

  function setDataset(key: string) {
    if (!data.datasets[key] || key === state.datasetKey) return;
    buildDatasetScene(key, false);
    const ds = data.datasets[key];
    const pt =
      state.pinnedId && !hiddenPointIds.has(state.pinnedId)
        ? ds.points.find((p) => p.id === state.pinnedId) ?? null
        : null;
    options.onSelect?.(pt, key);
  }

  function setHiddenPointIds(ids: readonly string[]) {
    hiddenPointIds = new Set(ids);
    buildDatasetScene(state.datasetKey, false);
    const ds = data.datasets[state.datasetKey];
    const pt =
      state.pinnedId && !hiddenPointIds.has(state.pinnedId)
        ? ds.points.find((p) => p.id === state.pinnedId) ?? null
        : null;
    options.onSelect?.(pt, state.datasetKey);
  }

  function getPointColor(pointId: string): string | null {
    const entry = pointEntries.find((e) => e.point.id === pointId);
    return entry ? resolvePointColor(entry.point, theme) : null;
  }

  function syncPopoverElement(el: HTMLElement | null, pointId: string | null) {
    popoverEl = el;
    popoverTransform = '';
    if (el && pointId) {
      updatePopoverPosition(state.width, state.height, state.width < 640);
    }
  }

  function syncTheme() {
    theme = readThemeTokens();
    applyThemeToStage();
    if (prefersReducedMotion) {
      renderNowSync();
    } else {
      scheduleRender();
    }
  }

  // --- Pointer Picking ---
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  let pointerDownPos = { x: 0, y: 0 };
  let isDragging = false;

  type PointerPick = { pointId: string | null; frontier: FrontierPick | null };

  // World units covered by one CSS pixel at a given distance from the camera.
  const worldPerPixel = (distance: number) =>
    (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / Math.max(1, state.height);

  // One ray, two targets. A pillar's generous hit box wins, except where the pointer sits
  // right on the beam and the beam is nearer the camera than that pillar. Past the pillars,
  // the ridge answers to a much wider hit tube, so the thin beam never needs pixel hunting.
  function pickAtEvent(e: PointerEvent): PointerPick {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { pointId: null, frontier: null };
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);

    const isRevealedHit = (hit: THREE.Intersection) => {
      const pid = hit.object.userData.pointId as string;
      const entry = pointEntries.find((en) => en.point.id === pid);
      return Boolean(entry && entry.pillarScale >= WALKTHROUGH_CALLOUT_SCALE_THRESHOLD);
    };

    // Prioritize exact intersections against visible rendered voxel caps and columns first.
    // If the nearest rendered pillar hit is still entering (< 55% reveal), block selection
    // instead of falling through to a farther neighbor's invisible hitbox.
    const visibleRenderedPickMeshes = renderedPickMeshes.filter((mesh) => {
      const pid = mesh.userData.pointId as string;
      const entry = pointEntries.find((en) => en.point.id === pid);
      return Boolean(entry && entry.group.visible);
    });
    const exactHits = raycaster.intersectObjects(visibleRenderedPickMeshes, false);
    const nearestExact = exactHits[0] ?? null;
    let pillar: THREE.Intersection | null = null;
    if (nearestExact) {
      pillar = isRevealedHit(nearestExact) ? nearestExact : null;
    } else {
      const fallbackHits = raycaster.intersectObjects(hitMeshes, false);
      pillar = fallbackHits.find(isRevealedHit) ?? null;
    }

    const coarse = e.pointerType !== 'mouse';
    const ridge =
      frontier && state.frontierReveal >= 0.99
        ? frontier.pick(raycaster.ray, worldPerPixel, coarse ? 24 : 14)
        : null;

    if (pillar && ridge && ridge.pixelGap <= (coarse ? 9 : 5) && ridge.depth < pillar.distance) {
      return { pointId: null, frontier: ridge };
    }
    if (pillar) return { pointId: pillar.object.userData.pointId as string, frontier: null };
    return { pointId: null, frontier: ridge };
  }

  const onPointerDown = (e: PointerEvent) => {
    isDragging = true;
    pointerDownPos = { x: e.clientX, y: e.clientY };
    state.camAnim = null;
    pauseAutoOrbit(6500);
    if (!prefersReducedMotion) {
      scheduleRender();
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (isDragging) {
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 3) {
        state.userHasOrbited = true;
        if (
          state.walkthroughPlaying ||
          state.walkthroughStepTransition ||
          state.pausedStepTransition ||
          state.walkthroughState === 'idle'
        ) {
          settleWalkthroughForInteraction(false);
        }
      }
      pauseAutoOrbit(6500);
      if (prefersReducedMotion) {
        state.dampingFrames = 0;
        controls.update();
        renderNowSync();
      } else {
        state.dampingFrames = 3;
        scheduleRender();
      }
      return;
    }
    if (e.pointerType === 'touch') return;
    const pick = pickAtEvent(e);
    setCanvasHovered(pick.pointId);
    setFrontierHover(pick.frontier);
  };

  const onPointerUp = (e: PointerEvent) => {
    const dx = e.clientX - pointerDownPos.x;
    const dy = e.clientY - pointerDownPos.y;
    const wasDragging = isDragging;
    isDragging = false;
    if (wasDragging) {
      if (prefersReducedMotion) {
        state.dampingFrames = 0;
        controls.update();
        renderNowSync();
      } else {
        state.dampingFrames = 3;
        scheduleRender();
      }
    }
    if (Math.hypot(dx, dy) < 6 && canvasWrap.contains(e.target as Node)) {
      const pick = pickAtEvent(e);
      if (pick.pointId) {
        if (
          state.walkthroughPlaying ||
          state.walkthroughStepTransition ||
          state.walkthroughState === 'idle'
        ) {
          settleWalkthroughForInteraction(false);
        }
        dismissFrontier();
        closePopover();
        if (state.pinnedId === pick.pointId && !isAnchorId(pick.pointId)) {
          // Clicking an already-pinned non-anchor pillar unpins it cleanly.
          selectPoint(null);
        } else {
          selectPoint(pick.pointId);
        }
      } else if (pick.frontier) {
        if (
          state.walkthroughPlaying ||
          state.walkthroughStepTransition ||
          state.walkthroughState === 'idle'
        ) {
          settleWalkthroughForInteraction(false);
        }
        closePopover();
        // A tap on the ridge pins its plate; a second tap lets it go.
        setFrontierPinned(state.frontierPinned ? null : pick.frontier);
      } else {
        // Clicking/tapping empty stage dismisses popover first, then pinned frontier, then pinned label.
        if (state.popoverPointId !== null) {
          closePopover();
        } else if (state.frontierPinned !== null) {
          setFrontierPinned(null);
        } else if (state.pinnedId !== null) {
          selectPoint(null);
        }
      }
    }
  };

  const onPointerLeave = (e: PointerEvent) => {
    if (e.buttons === 0) isDragging = false;
    if (state.canvasHoveredId) setCanvasHovered(null);
    setFrontierHover(null);
  };

  const onDocumentKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    if (state.popoverPointId !== null) {
      const prevId = state.popoverPointId;
      closePopover();
      focusPointLabel(prevId);
    } else if (activeFrontier()) {
      dismissFrontier();
    } else if (state.pinnedId !== null) {
      selectPoint(null);
    }
  };

  const onDocumentClick = (e: MouseEvent) => {
    const target = e.target as Node | null;
    if (!target) return;
    const insideStage = root.contains(target) || Boolean(popoverEl?.contains(target));
    if (insideStage) return;
    if (state.frontierPinned) setFrontierPinned(null);
    if (state.popoverPointId !== null) closePopover();
  };

  const onHandleEnter = () => {
    if (frontier) setFrontierHover(frontier.midpoint);
  };
  const onHandleLeave = () => setFrontierHover(null);
  const onHandleFocus = () => {
    if (frontier && frontierHandleEl.matches(':focus-visible')) {
      setFrontierHover(frontier.midpoint);
    }
  };
  const onHandleClick = (e: MouseEvent) => {
    e.stopPropagation();
    if (!frontier) return;
    if (
      state.walkthroughPlaying ||
      state.walkthroughStepTransition ||
      state.pausedStepTransition ||
      state.walkthroughState === 'idle' ||
      state.walkthroughState === 'paused'
    ) {
      settleWalkthroughForInteraction(false);
    }
    setFrontierPinned(state.frontierPinned ? null : frontier.midpoint);
  };

  const onWheel = () => {
    if (
      state.walkthroughPlaying ||
      state.walkthroughStepTransition ||
      state.pausedStepTransition ||
      state.walkthroughState === 'idle'
    ) {
      settleWalkthroughForInteraction(false);
    }
    state.camAnim = null;
    pauseAutoOrbit(6000);
    if (prefersReducedMotion) {
      state.dampingFrames = 0;
      controls.update();
      renderNowSync();
    } else {
      state.dampingFrames = 3;
      scheduleRender();
    }
  };

  const onControlStart = () => {
    state.camAnim = null;
    pauseAutoOrbit(6500);
    if (!prefersReducedMotion) {
      state.dampingFrames = 3;
      scheduleRender();
    }
  };

  const onControlChange = () => {
    if (prefersReducedMotion) {
      renderNowSync();
    } else {
      state.needsRender = true;
    }
  };

  canvasWrap.addEventListener('pointerdown', onPointerDown);
  canvasWrap.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvasWrap.addEventListener('pointerleave', onPointerLeave);
  canvasWrap.addEventListener('wheel', onWheel, { passive: true });
  document.addEventListener('keydown', onDocumentKeyDown);
  document.addEventListener('click', onDocumentClick);
  frontierHandleEl.addEventListener('pointerenter', onHandleEnter);
  frontierHandleEl.addEventListener('pointerleave', onHandleLeave);
  frontierHandleEl.addEventListener('focus', onHandleFocus);
  frontierHandleEl.addEventListener('blur', onHandleLeave);
  frontierHandleEl.addEventListener('click', onHandleClick);
  controls.addEventListener('start', onControlStart);
  controls.addEventListener('change', onControlChange);

  // --- 3D-to-2D Projection & Strict Zero-Clipping Overlap Solver ---
  const tmpVec = new THREE.Vector3();
  const capWorldTmp = new THREE.Vector3();
  const camDirTmp = new THREE.Vector3();
  const orbitOffsetTmp = new THREE.Vector3();
  const orbitSphericalTmp = new THREE.Spherical();
  const tickPosTmp = new THREE.Vector3();
  let isTopRail = false;
  let isSideRail = false;
  let isFrontRail = false;
  const xTitlePosTopSide = new THREE.Vector3(0.0, -0.75, STAGE_D / 2 + 2.15);
  const xTitlePosMobile = new THREE.Vector3(-0.35, -1.35, STAGE_D / 2 + 2.65);
  const yTitlePosTop = new THREE.Vector3(-STAGE_W / 2 - 2.65, 0, 0.0);
  const yTitlePosTopMobile = new THREE.Vector3(-STAGE_W / 2 - 0.85, 0, -STAGE_D / 2 - 1.65);
  const yTitlePosFront = new THREE.Vector3(STAGE_W / 2 + 1.85, -1.05, 0.0);
  const yTitlePosMobile = new THREE.Vector3(STAGE_W / 2 + 2.45, -1.35, 0.35);
  const zTitlePosSide = new THREE.Vector3(-STAGE_W / 2 - 2.25, STAGE_H * 0.44, -STAGE_D / 2);
  const zTitlePosFront = new THREE.Vector3(-STAGE_W / 2, STAGE_H * 0.44, STAGE_D / 2 + 2.55);
  const zTitlePosMobile = new THREE.Vector3(-STAGE_W / 2 - 0.15, STAGE_H + 1.05, STAGE_D / 2 + 0.25);
  const zTitlePosSideMobile = new THREE.Vector3(-STAGE_W / 2 - 0.55, STAGE_H + 1.05, -STAGE_D / 2);
  const zTitlePosFrontMobile = new THREE.Vector3(-STAGE_W / 2, STAGE_H + 1.05, STAGE_D / 2 + 0.55);

  function renderScene() {
    if (shadowDirty) {
      renderer.shadowMap.needsUpdate = true;
      shadowDirty = false;
    }
    renderer.render(scene, camera);
  }

  function setMarkerHidden(m: AxisMarker) {
    if (m.lastOpacity !== '0') {
      m.el.style.opacity = '0';
      m.lastOpacity = '0';
    }
  }

  function setEntryHidden(e: PointEntry) {
    if (e.lastOpacity !== '0') {
      e.labelEl.dataset.shown = 'false';
      e.labelEl.style.opacity = '0';
      e.lastOpacity = '0';
    }
    if (e.lastVisible) {
      e.labelEl.style.pointerEvents = 'none';
      e.labelEl.tabIndex = -1;
      e.labelEl.setAttribute('aria-hidden', 'true');
      e.lastVisible = false;
    }
    if (e.lastLine !== 'hidden') {
      e.leaderLine.dataset.shown = 'false';
      e.leaderLine.setAttribute('opacity', '0');
      e.lastLine = 'hidden';
    }
    lastLabelRects.delete(e.point.id);
  }

  function updatePopoverPosition(W: number, H: number, isMobile: boolean) {
    if (!popoverEl || !state.popoverPointId) return;
    const entry = pointEntries.find((e) => e.point.id === state.popoverPointId);
    if (!entry) return;

    // Use the actual measured stage dimensions (not clamped >= 260) so zoomed/narrow viewports never clip.
    const rect = container.getBoundingClientRect();
    const stageW = rect.width > 0 ? rect.width : container.clientWidth || root.clientWidth || W;
    const stageH = rect.height > 0 ? rect.height : container.clientHeight || root.clientHeight || H;
    const pad = isMobile ? 8 : 12;
    const maxW = Math.max(0, stageW - pad * 2);
    const maxH = Math.max(0, stageH - pad * 2);
    const pw = Math.min(popoverEl.offsetWidth || (isMobile ? 312 : 332), maxW);
    const ph = Math.min(popoverEl.offsetHeight || 260, maxH);

    const labelRect = lastLabelRects.get(entry.point.id);
    capWorldTmp.set(entry.wx, entry.capGroup.position.y + entry.capSize * 0.5, entry.wz);
    const capPt = projectToScreen(capWorldTmp);

    const ax = clamp(
      labelRect ? (labelRect.left + labelRect.right) / 2 : capPt.x,
      pad,
      Math.max(pad, stageW - pad),
    );
    const ay = clamp(
      labelRect ? (labelRect.top + labelRect.bottom) / 2 : capPt.y,
      pad,
      Math.max(pad, stageH - pad),
    );
    const clear = 8;
    const keepClear: ScreenRect = labelRect
      ? {
          left: labelRect.left - clear,
          top: labelRect.top - clear,
          right: labelRect.right + clear,
          bottom: labelRect.bottom + clear,
        }
      : {
          left: ax - 18,
          top: ay - 18,
          right: ax + 18,
          bottom: ay + 18,
        };

    const { left, top } = placeFrontierTip({
      anchorX: ax,
      anchorY: ay,
      width: pw,
      height: ph,
      stageWidth: stageW,
      stageHeight: stageH,
      pad,
      gap: isMobile ? 12 : 16,
      keepClear,
    });

    const tf = `translate3d(${left}px, ${top}px, 0)`;
    if (popoverTransform !== tf) {
      popoverEl.style.transform = tf;
      popoverTransform = tf;
    }
  }

  function refreshOverlayMetricsIfNeeded(isMobile: boolean) {
    const modeKey = `${isMobile ? 'm' : 'd'}:${state.activePreset}:${isTopRail ? 't' : 'n'}`;
    if (modeKey !== lastOverlayModeKey) {
      for (const m of axisMarkers) {
        if (m.isTitle) {
          const wantText = isMobile ? m.shortText : m.fullText;
          if (m.el.textContent !== wantText) m.el.textContent = wantText;
        }
        if (m.isTitle && m.axis === 'z') {
          m.isVertical = !isMobile;
          m.el.classList.toggle('is-vertical', m.isVertical);
        } else if (m.isTitle && m.axis === 'y') {
          m.isVertical = !isMobile && isTopRail;
          m.el.classList.toggle('is-vertical', m.isVertical);
        }
      }
      lastOverlayModeKey = modeKey;
      overlayMetricsDirty = true;
    }

    if (!overlayMetricsDirty) return;

    // Single batched read pass (avoids interleaved read/write forced layouts per frame).
    for (const m of axisMarkers) {
      m.cachedW = m.el.offsetWidth || (m.isTitle ? 100 : 18);
      m.cachedH = m.el.offsetHeight || 16;
    }
    for (const e of pointEntries) {
      e.cachedW = e.labelEl.offsetWidth || 104;
      e.cachedH = e.labelEl.offsetHeight || 26;
    }
    frontierTipDirty = true;
    overlayMetricsDirty = false;
  }

  function hideFrontierLeader() {
    if (frontierLeaderSig !== 'hidden') {
      frontierLeader.setAttribute('opacity', '0');
      frontierAnchor.setAttribute('opacity', '0');
      frontierLeaderSig = 'hidden';
    }
  }

  // Projects the ridge handle and, while the frontier is hovered or pinned, the plate and its
  // leader. The plate is clamped so it can never leave the stage, at any size or camera angle.
  // Returns where the handle sits, so method callouts can be laid out around it.
  function updateFrontierOverlay(
    W: number,
    H: number,
    isMobile: boolean,
  ): { x: number; y: number } | null {
    let handleShown = false;
    let handleAt: { x: number; y: number } | null = null;
    if (frontier && state.frontierReveal >= 0.99) {
      const hp = projectToScreen(frontier.midpoint.point);
      if (hp.inFront && hp.x > 12 && hp.x < W - 12 && hp.y > 12 && hp.y < H - 12) {
        handleShown = true;
        handleAt = { x: Math.round(hp.x), y: Math.round(hp.y) };
        const tf = `translate3d(${handleAt.x}px, ${handleAt.y}px, 0)`;
        if (frontierHandleTransform !== tf) {
          frontierHandleEl.style.transform = tf;
          frontierHandleTransform = tf;
        }
      }
    }
    if (handleShown !== frontierHandleShown) {
      frontierHandleEl.style.opacity = handleShown ? '1' : '0';
      frontierHandleEl.style.pointerEvents = handleShown ? 'auto' : 'none';
      frontierHandleEl.tabIndex = handleShown ? 0 : -1;
      frontierHandleShown = handleShown;
    }

    const ridge = frontier;
    const active = ridge ? activeFrontier() : null;
    if (!ridge || !active) {
      hideFrontierLeader();
      return handleAt;
    }

    if (frontierTipDirty) {
      frontierTipW = frontierTipEl.offsetWidth || 280;
      frontierTipH = frontierTipEl.offsetHeight || 180;
      frontierTipDirty = false;
    }

    const ap = projectToScreen(active.point);
    const pad = isMobile ? 8 : 12;
    const ax = clamp(ap.x, pad, W - pad);
    const ay = clamp(ap.y, pad, H - pad);
    // Keep the hovered stretch of ridge and its two pillar caps readable beside the plate.
    const segStart = projectToScreen(ridge.vertexAt(active.segment));
    const segEnd = projectToScreen(ridge.vertexAt(active.segment + 1));
    const clear = 14;
    const { left, top } = placeFrontierTip({
      keepClear: {
        left: Math.min(segStart.x, segEnd.x) - clear,
        top: Math.min(segStart.y, segEnd.y) - clear,
        right: Math.max(segStart.x, segEnd.x) + clear,
        bottom: Math.max(segStart.y, segEnd.y) + clear,
      },
      anchorX: ax,
      anchorY: ay,
      width: frontierTipW,
      height: frontierTipH,
      stageWidth: W,
      stageHeight: H,
      pad,
      gap: isMobile ? 16 : 20,
    });
    const tf = `translate3d(${left}px, ${top}px, 0)`;
    if (frontierTipTransform !== tf) {
      frontierTipEl.style.transform = tf;
      frontierTipTransform = tf;
    }

    // Leader from the nearest edge of the plate to the hovered point on the ridge.
    const cx = clamp(ax, left + 10, Math.max(left + 10, left + frontierTipW - 10));
    const cy = clamp(ay, top, top + frontierTipH);
    const inside = ax > left && ax < left + frontierTipW && ay > top && ay < top + frontierTipH;
    const sig =
      inside || !ap.inFront
        ? 'hidden'
        : `${cx.toFixed(1)},${cy.toFixed(1)},${ax.toFixed(1)},${ay.toFixed(1)}`;
    if (sig === 'hidden') {
      hideFrontierLeader();
    } else if (frontierLeaderSig !== sig) {
      frontierLeader.setAttribute('x1', cx.toFixed(1));
      frontierLeader.setAttribute('y1', cy.toFixed(1));
      frontierLeader.setAttribute('x2', ax.toFixed(1));
      frontierLeader.setAttribute('y2', ay.toFixed(1));
      frontierLeader.setAttribute('opacity', '1');
      frontierAnchor.setAttribute('x', (ax - 3.5).toFixed(1));
      frontierAnchor.setAttribute('y', (ay - 3.5).toFixed(1));
      frontierAnchor.setAttribute('opacity', '1');
      frontierLeaderSig = sig;
    }
    return handleAt;
  }

  function projectToScreen(vec3: THREE.Vector3) {
    tmpVec.copy(vec3).project(camera);
    return {
      x: (tmpVec.x * 0.5 + 0.5) * state.width,
      y: (-tmpVec.y * 0.5 + 0.5) * state.height,
      z: tmpVec.z,
      inFront: tmpVec.z < 1.0,
    };
  }

  function updateDynamicWalls() {
    camDirTmp.copy(camera.position).sub(controls.target);
    if (camDirTmp.lengthSq() > 1e-8) camDirTmp.normalize();
    else camDirTmp.set(0, 1, 0);

    const overheadFade = clamp((0.86 - camDirTmp.y) / 0.12, 0, 1);
    const visSide =
      camera.position.x < -STAGE_W / 2
        ? 0
        : clamp((camDirTmp.x - 0.14) / 0.14, 0, 1) * overheadFade;
    wallSideGroup.visible = visSide > 0.01;
    wallSideMat.opacity = 0.72 * visSide;
    (wallSideGrid.material as THREE.LineBasicMaterial).opacity = (theme.isDark ? 0.2 : 0.14) * visSide;
    (wallSideBorder.material as THREE.LineBasicMaterial).opacity = (theme.isDark ? 0.5 : 0.42) * visSide;

    const visBack =
      camera.position.z < -STAGE_D / 2
        ? 0
        : clamp((camDirTmp.z - 0.14) / 0.14, 0, 1) * overheadFade;
    wallBackGroup.visible = visBack > 0.01;
    wallBackMat.opacity = 0.72 * visBack;
    (wallBackGrid.material as THREE.LineBasicMaterial).opacity = (theme.isDark ? 0.2 : 0.14) * visBack;
    (wallBackBorder.material as THREE.LineBasicMaterial).opacity = (theme.isDark ? 0.5 : 0.42) * visBack;

    // Gate axis rails and projected tick anchors on live camera viewing angle and wall visibility
    // rather than userHasOrbited, so small drags and wheel zoom never jump axes or anchor ticks
    // to a culled wall.
    isTopRail = camDirTmp.y > 0.82;
    isSideRail = !isTopRail && !wallSideGroup.visible && wallBackGroup.visible;
    isFrontRail =
      !isTopRail && wallSideGroup.visible && !wallBackGroup.visible && camera.position.x > STAGE_W / 2;

    floorYLeftTickLines.visible = isTopRail;
    floorYRightTickLines.visible = !isTopRail;
    zFrontLeftTickLines.visible = !isTopRail && !isSideRail;
    zBackLeftTickLines.visible = isSideRail;
  }

  function updateProjectedOverlays() {
    const W = state.width;
    const H = state.height;
    const isMobile = W < 640;
    const padX = isMobile ? 8 : 12;
    const padY = isMobile ? 8 : 12;

    refreshOverlayMetricsIfNeeded(isMobile);

    const hiddenAxis =
      state.activePreset === 'top'
        ? 'z'
        : state.activePreset === 'side'
          ? 'y'
          : state.activePreset === 'front'
            ? 'x'
            : null;

    type FixedBox = { x: number; y: number; w: number; h: number };
    type RectBox = { left: number; top: number; right: number; bottom: number };
    const fixedObstacles: FixedBox[] = [];
    const placedAxisBoxes: RectBox[] = [];

    const overlapsAnyRect = (box: RectBox, list: RectBox[], margin = 2) => {
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (
          box.left < b.right + margin &&
          box.right > b.left - margin &&
          box.top < b.bottom + margin &&
          box.bottom > b.top - margin
        ) {
          return true;
        }
      }
      return false;
    };

    // 1a. Axis titles first (always prioritized and strictly clamped inside canvas bounds)
    for (const m of axisMarkers) {
      if (!m.isTitle) continue;
      if (m.axis === hiddenAxis) {
        setMarkerHidden(m);
        continue;
      }

      let worldPos = m.pos;
      if (m.axis === 'z') {
        if (isFrontRail) worldPos = isMobile ? zTitlePosFrontMobile : zTitlePosFront;
        else if (isSideRail) worldPos = isMobile ? zTitlePosSideMobile : zTitlePosSide;
        else if (isMobile) worldPos = zTitlePosMobile;
      } else if (m.axis === 'x') {
        if (isTopRail || isSideRail) worldPos = xTitlePosTopSide;
        else if (isMobile && state.activePreset === 'hero') worldPos = xTitlePosMobile;
      } else if (m.axis === 'y') {
        if (isFrontRail) worldPos = yTitlePosFront;
        else if (isTopRail) worldPos = isMobile ? yTitlePosTopMobile : yTitlePosTop;
        else if (isMobile && state.activePreset === 'hero') worldPos = yTitlePosMobile;
      }

      const p = projectToScreen(worldPos);
      if (!p.inFront || p.x < -40 || p.x > W + 40 || p.y < -30 || p.y > H + 30) {
        setMarkerHidden(m);
        continue;
      }

      const ew = m.cachedW || 100;
      const eh = m.cachedH || 16;
      const left = Math.round(clamp(p.x - ew / 2, 6, Math.max(6, W - 6 - ew)));
      const top = Math.round(clamp(p.y - eh / 2, 6, Math.max(6, H - 6 - eh)));

      const tf = m.isVertical
        ? `translate3d(${left}px, ${top}px, 0) rotate(180deg)`
        : `translate3d(${left}px, ${top}px, 0)`;
      if (m.lastOpacity !== '1') {
        m.el.style.opacity = '1';
        m.lastOpacity = '1';
      }
      if (m.lastTransform !== tf) {
        m.el.style.transform = tf;
        m.lastTransform = tf;
      }

      fixedObstacles.push({ x: left + ew / 2, y: top + eh / 2, w: ew + 8, h: eh + 8 });
      placedAxisBoxes.push({ left, top, right: left + ew, bottom: top + eh });
    }

    // 1b. Axis ticks second: endpoints first, skipping any tick whose box would collide
    // with an axis title or higher-priority tick.
    const tickMarkers: AxisMarker[] = [];
    for (const m of axisMarkers) {
      if (m.isTitle) continue;
      if (m.axis === hiddenAxis) {
        setMarkerHidden(m);
        continue;
      }
      tickMarkers.push(m);
    }
    tickMarkers.sort((a, b) => Number(b.isEndpoint) - Number(a.isEndpoint));

    for (const m of tickMarkers) {
      let tickWorldPos = m.pos;
      if (m.tickValue !== null) {
        if (isTopRail && m.axis === 'y') {
          tickPosTmp.set(-STAGE_W / 2 - 0.5, 0, mapZ(m.tickValue));
          tickWorldPos = tickPosTmp;
        } else if (isSideRail && m.axis === 'z') {
          tickPosTmp.set(-STAGE_W / 2 - 0.58, mapY(m.tickValue), -STAGE_D / 2);
          tickWorldPos = tickPosTmp;
        } else if (isFrontRail) {
          if (m.axis === 'y') {
            tickPosTmp.set(STAGE_W / 2 + 0.5, -0.25, mapZ(m.tickValue));
            tickWorldPos = tickPosTmp;
          } else if (m.axis === 'z') {
            tickPosTmp.set(-STAGE_W / 2, mapY(m.tickValue), STAGE_D / 2 + 0.82);
            tickWorldPos = tickPosTmp;
          }
        }
      }

      const p = projectToScreen(tickWorldPos);
      if (!p.inFront || p.x < -40 || p.x > W + 40 || p.y < -30 || p.y > H + 30) {
        setMarkerHidden(m);
        continue;
      }

      const ew = m.cachedW || 18;
      const eh = m.cachedH || 16;
      const left = Math.round(clamp(p.x - ew / 2, 6, Math.max(6, W - 6 - ew)));
      const top = Math.round(clamp(p.y - eh / 2, 6, Math.max(6, H - 6 - eh)));
      const box: RectBox = { left, top, right: left + ew, bottom: top + eh };

      if (overlapsAnyRect(box, placedAxisBoxes, 2)) {
        setMarkerHidden(m);
        continue;
      }

      const tf = `translate3d(${left}px, ${top}px, 0)`;
      if (m.lastOpacity !== '1') {
        m.el.style.opacity = '1';
        m.lastOpacity = '1';
      }
      if (m.lastTransform !== tf) {
        m.el.style.transform = tf;
        m.lastTransform = tf;
      }
      placedAxisBoxes.push(box);
      if (!isMobile) {
        fixedObstacles.push({ x: left + ew / 2, y: top + eh / 2, w: ew + 4, h: eh + 4 });
      }
    }

    // Callouts keep clear of the ridge handle, so it is never buried under a label.
    const handleAt = updateFrontierOverlay(W, H, isMobile);
    if (handleAt) {
      const reach = isMobile ? 30 : 24;
      fixedObstacles.push({ x: handleAt.x, y: handleAt.y, w: reach, h: reach });
    }

    // 3. Method labels:
    // - 'off': all labels + leaders hidden (pillar hover/click/crosshair/inspector remain active).
    // - 'hover' (default): Hero + Oracle at rest; non-anchors appear on hover, hold 3s, then fade.
    // - 'all': all dataset labels visible on desktop (mobile prioritizes anchors + active/pinned).
    for (const e of pointEntries) {
      capWorldTmp.set(e.wx, e.capGroup.position.y, e.wz);
      const capSp = projectToScreen(capWorldTmp);
      const rx = capSp.inFront ? Math.round(capSp.x) : -1;
      const ry = capSp.inFront ? Math.round(capSp.y) : -1;
      if (e.lastCapX !== rx || e.lastCapY !== ry) {
        e.lastCapX = rx;
        e.lastCapY = ry;
        e.labelEl.dataset.pillarX = String(rx);
        e.labelEl.dataset.pillarY = String(ry);
      }
    }

    if (state.labelMode === 'off') {
      for (const e of pointEntries) {
        setEntryHidden(e);
      }
      updatePopoverPosition(W, H, isMobile);
      return;
    }

    const activeId = state.hoveredId || state.pinnedId;
    const topSafe = padY + (isMobile ? 4 : 6);
    const bottomSafe = H - padY - (isMobile ? 28 : 26);

    type LayoutItem = {
      entry: PointEntry;
      ax: number;
      ay: number;
      x: number;
      y: number;
      prefX: number;
      prefY: number;
      w: number;
      h: number;
      priority: number;
    };

    const items: LayoutItem[] = [];
    for (const e of pointEntries) {
      // Unrisen pillars never project premature floating callouts or leader lines.
      if (e.pillarScale < WALKTHROUGH_CALLOUT_SCALE_THRESHOLD) {
        setEntryHidden(e);
        continue;
      }

      const id = e.point.id;
      const isAnchor = isAnchorEntry(e);
      const isPinned = id === state.pinnedId;
      const isHovered = id === state.hoveredId;
      const isLingering = lingeringIds.has(id);
      const isFocused = id === state.labelFocusedId;
      const isPopoverTarget = id === state.popoverPointId;
      const isSelected = id === activeId;
      const inBeatCallouts =
        state.walkthroughStep < 3 &&
        walkthroughAnchors.beatCalloutIds[state.walkthroughStep].includes(id);

      const shouldShow =
        state.walkthroughStep < 3
          ? state.labelMode === 'all'
            ? !isMobile ||
              inBeatCallouts ||
              isAnchor ||
              frontierIds.has(id) ||
              isPinned ||
              isHovered ||
              isLingering ||
              isFocused ||
              isPopoverTarget
            : inBeatCallouts ||
              isPinned ||
              isHovered ||
              isLingering ||
              isFocused ||
              isPopoverTarget
          : state.labelMode === 'all'
            ? !isMobile ||
              isAnchor ||
              frontierIds.has(id) ||
              isPinned ||
              isHovered ||
              isLingering ||
              isFocused ||
              isPopoverTarget
            : !isMobile && !state.userHasOrbited && state.activePreset === 'hero'
              ? walkthroughAnchors.beatCalloutIds[3].includes(id) ||
                isAnchor ||
                isPinned ||
                isHovered ||
                isLingering ||
                isFocused ||
                isPopoverTarget
              : isAnchor || isPinned || isHovered || isLingering || isFocused || isPopoverTarget;

      if (!shouldShow) {
        setEntryHidden(e);
        continue;
      }

      capWorldTmp.set(e.wx, e.capGroup.position.y + e.capSize * 0.65, e.wz);
      const sp = projectToScreen(capWorldTmp);
      if (!sp.inFront) {
        setEntryHidden(e);
        continue;
      }

      if (!e.lastVisible) {
        e.labelEl.style.pointerEvents = 'auto';
        e.labelEl.tabIndex = 0;
        e.labelEl.removeAttribute('aria-hidden');
        e.lastVisible = true;
      }
      const lw = Math.min(e.cachedW || 104, W - padX * 2);
      const lh = e.cachedH || 26;

      let ox = 0;
      let oy = -lh * 0.85 - 14;
      if (e.isHero) {
        ox = isMobile
          ? lw * 0.34 + 16
          : state.activePreset === 'side'
            ? -18
            : state.activePreset === 'front'
              ? -12
              : lw * 0.54 + 26;
        oy = isMobile ? -lh - 28 : -lh - 34;
      } else if (e.isOracle) {
        ox = isMobile
          ? -lw * 0.45
          : state.activePreset === 'side'
            ? lw * 0.5 + 18
            : state.activePreset === 'front'
              ? lw * 0.42 + 16
              : 32;
        oy = isMobile ? -lh - 22 : -lh * 0.5 - 12;
      } else if (e.point.id === 'cf_phase') {
        ox = state.activePreset === 'top' ? lw * 0.62 + 24 : lw * 0.72 + 34;
        oy = state.activePreset === 'front' ? -lh * 1.1 - 18 : -lh * 0.45 - 8;
      } else if (e.point.id === 'cf_witness') {
        ox = state.activePreset === 'side' ? -lw * 0.75 - 28 : lw * 0.78 + 44;
        oy = state.activePreset === 'top' ? -lh * 1.4 - 22 : -lh * 1.35 - 24;
      } else if (e.point.id === 'cf_witness_val') {
        ox = state.activePreset === 'front' ? -lw * 0.72 - 26 : lw * 0.78 + 42;
        oy = state.activePreset === 'top' ? lh * 0.65 + 14 : lh * 0.55 + 12;
      } else if (e.point.id === 'cf_count_fixed') {
        ox = state.activePreset === 'side' ? lw * 0.78 + 38 : -lw * 0.72 - 28;
        oy = state.activePreset === 'front' ? lh * 0.8 + 18 : -lh * 0.55 - 10;
      } else if (e.point.id === 'cf_count_realloc_noreplay') {
        ox = state.activePreset === 'front' ? lw * 0.72 + 30 : -lw * 0.76 - 30;
        oy = state.activePreset === 'top' ? lh * 0.85 + 18 : state.activePreset === 'front' ? lh * 0.65 + 14 : lh * 0.35 + 8;
      } else if (e.point.id === 'h2o_q4_replay') {
        ox = state.activePreset === 'front' ? lw * 0.82 + 44 : lw * 0.75 + 36;
        oy = lh * 1.15 + 22;
      } else if (e.point.id === 'h2o_q4_noreplay') {
        ox = state.activePreset === 'front' ? -lw * 0.68 - 24 : -lw * 0.62 - 22;
        oy = lh * 0.75 + 14;
      } else if (e.point.id === 'cf2_c2b_unified' || e.point.id === 'cf2_c2c_calibrated') {
        ox = lw * 0.68 + 26;
        oy = -lh * 0.85 - 12;
      } else if (e.point.id === 'hybrid_novel') {
        ox = state.activePreset === 'front' ? lw * 0.55 + 18 : lw * 0.68 + 26;
        oy = state.activePreset === 'front' ? -lh * 1.45 - 26 : -lh * 0.45 - 8;
      } else if (e.point.id === 'h2o_q4') {
        ox =
          state.activePreset === 'front'
            ? lw * 0.62 + 34
            : state.activePreset === 'side'
              ? lw * 0.68 + 26
              : -lw * 0.68 - 22;
        oy =
          state.activePreset === 'front'
            ? -lh * 0.55 - 8
            : state.activePreset === 'side'
              ? -lh * 0.5 - 6
              : -lh * 0.7 - 10;
      } else if (e.point.id === 'kivi_2bit') {
        ox = state.activePreset === 'front' ? lw * 0.92 + 62 : lw * 0.68 + 26;
        oy = state.activePreset === 'front' ? -lh * 0.35 - 6 : -lh * 0.35;
      } else if (e.point.id === 'd2o_merge') {
        ox = state.activePreset === 'front' ? lw * 0.85 + 56 : -lw * 0.72 - 26;
        oy = state.activePreset === 'front' ? 4 : -lh * 0.35;
      } else if (e.point.id === 'kvmerger_cosine') {
        ox = state.activePreset === 'front' ? lw * 2.15 + 135 : -lw * 0.68 - 24;
        oy = state.activePreset === 'front' ? -lh * 0.8 - 10 : 8;
      } else if (e.point.id === 'sparse_only') {
        ox = isMobile ? -10 : state.activePreset === 'front' ? lw * 2.0 + 118 : lw * 0.55 + 22;
        oy = isMobile ? 26 : state.activePreset === 'front' ? 14 : -14;
      } else if (e.point.id === 'hybrid_delta') {
        ox = state.activePreset === 'front' ? lw * 2.35 + 150 : lw * 0.52 + 20;
        oy = state.activePreset === 'front' ? 32 : 18;
      } else if (e.point.id === 'quest_query_aware') {
        ox =
          state.activePreset === 'top'
            ? lw * 0.62 + 16
            : state.activePreset === 'front'
              ? lw * 0.22 + 14
              : state.activePreset === 'side'
                ? lw * 0.56 + 24
                : 28;
        oy =
          state.activePreset === 'top'
            ? -4
            : state.activePreset === 'front'
              ? -lh * 1.55 - 24
              : state.activePreset === 'side'
                ? -lh - 14
                : -lh * 0.65 - 12;
      } else if (e.point.id === 'h2o_age_norm') {
        ox =
          state.activePreset === 'front'
            ? lw * 0.88 + 66
            : state.activePreset === 'side'
              ? -lw * 0.42 - 10
              : -lw * 0.58 - 20;
        oy = state.activePreset === 'front' ? 34 : -lh * 0.6 - 12;
      } else if (e.point.id === 'streaming_rerotated') {
        ox = state.activePreset === 'front' ? lw * 2.1 + 128 : -lw * 0.68 - 24;
        oy = state.activePreset === 'front' ? -lh * 1.55 - 20 : -16;
      } else if (e.point.id === 'snapkv_maxpool5') {
        ox =
          state.activePreset === 'front'
            ? lw * 0.92 + 76
            : state.activePreset === 'side'
              ? -lw * 1.45 - 24
              : -lw * 0.68 - 24;
        oy = state.activePreset === 'front' ? -14 : -6;
      } else if (e.point.id === 'token_topk_surprise') {
        ox =
          state.activePreset === 'front'
            ? lw * 1.05 + 84
            : state.activePreset === 'side'
              ? lw * 0.62 + 24
              : -lw * 0.16;
        oy = state.activePreset === 'front' ? -8 : state.activePreset === 'side' ? 12 : -lh * 0.9 - 14;
      } else if (e.point.id === 'fixed_grid_ablation') {
        ox = state.activePreset === 'front' ? lw * 1.95 + 110 : lw * 0.66 + 24;
        oy = state.activePreset === 'front' ? -lh * 1.85 - 26 : -lh * 0.55 - 8;
      }

      const priority = e.isHero ? 100 : isSelected ? 96 : e.isOracle ? 90 : 40 + e.point.agg * 0.3;
      const minCX = padX + lw / 2;
      const maxCX = Math.max(minCX, W - padX - lw / 2);
      const minCY = topSafe + lh / 2;
      const maxCY = Math.max(minCY, bottomSafe - lh / 2);

      items.push({
        entry: e,
        ax: sp.x,
        ay: sp.y,
        x: clamp(sp.x + ox, minCX, maxCX),
        y: clamp(sp.y + oy, minCY, maxCY),
        prefX: sp.x + ox,
        prefY: sp.y + oy,
        w: lw,
        h: lh,
        priority,
      });
    }

    // 56-iteration 2D overlap repulsion solver (label-vs-label AND label-vs-fixed obstacles).
    // Final 40 iterations run pure hard separation without spring-back so dense 16-method
    // chains diffuse completely and never pull back onto fixed axis titles, ticks, or each other.
    const gapX = isMobile ? 8 : 8;
    const gapY = isMobile ? 8 : 5;
    for (let iter = 0; iter < 56; iter++) {
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minX = (a.w + b.w) / 2 + gapX;
          const minY = (a.h + b.h) / 2 + gapY;
          const overlapX = minX - Math.abs(dx);
          const overlapY = minY - Math.abs(dy);

          if (overlapX > 0 && overlapY > 0) {
            const aWeight = a.priority >= 90 ? 0.2 : 0.5;
            const bWeight = b.priority >= 90 ? 0.2 : 0.5;
            const sum = aWeight + bWeight;
            const wa = aWeight / sum;
            const wb = bWeight / sum;

            const aMinCX = padX + a.w / 2;
            const aMaxCX = Math.max(aMinCX, W - padX - a.w / 2);
            const bMinCX = padX + b.w / 2;
            const bMaxCX = Math.max(bMinCX, W - padX - b.w / 2);
            const aMinCY = topSafe + a.h / 2;
            const bMinCY = topSafe + b.h / 2;
            const canSplitHoriz =
              (a.x <= b.x ? bMaxCX - aMinCX : aMaxCX - bMinCX) >= (a.w + b.w) / 2 + gapX;
            const pinnedAtTop = a.y <= aMinCY + 6 && b.y <= bMinCY + 6;

            if (overlapY <= overlapX * 1.15 && !(pinnedAtTop && canSplitHoriz)) {
              const dir = dy >= 0 ? 1 : -1;
              const push = overlapY + 1.5;
              a.y -= dir * push * wa;
              b.y += dir * push * wb;
            } else {
              const dir = dx >= 0 ? 1 : -1;
              const push = overlapX + 1.5;
              a.x -= dir * push * wa;
              b.x += dir * push * wb;
            }
          }
        }

        // Push method callouts cleanly away from axis titles and the frontier handle
        const it = items[i];
        const minCX = padX + it.w / 2;
        const maxCX = Math.max(minCX, W - padX - it.w / 2);
        const minCY = topSafe + it.h / 2;
        const maxCY = Math.max(minCY, bottomSafe - it.h / 2);

        for (const obs of fixedObstacles) {
          const dx = it.x - obs.x;
          const dy = it.y - obs.y;
          const minX = (it.w + obs.w) / 2 + 4;
          const minY = (it.h + obs.h) / 2 + 4;
          const overlapX = minX - Math.abs(dx);
          const overlapY = minY - Math.abs(dy);
          if (overlapX > 0 && overlapY > 0) {
            const canPushUp = obs.y - minY >= minCY;
            const canPushDown = obs.y + minY <= maxCY;
            const canPushLeft = obs.x - minX >= minCX;
            const canPushRight = obs.x + minX <= maxCX;

            if (overlapY <= overlapX * 1.1) {
              let dir = dy >= 0 ? 1 : -1;
              if (dir < 0 && !canPushUp && canPushDown) dir = 1;
              else if (dir > 0 && !canPushDown && canPushUp) dir = -1;
              if ((dir < 0 && !canPushUp) || (dir > 0 && !canPushDown)) {
                // Vertical room is blocked by frame edge; separate horizontally toward open space.
                const xDir = canPushLeft && (!canPushRight || dx <= 0) ? -1 : 1;
                it.x += xDir * (overlapX + 2);
              } else {
                it.y += dir * (overlapY + 2);
              }
            } else {
              let dir = dx >= 0 ? 1 : -1;
              if (dir > 0 && !canPushRight && canPushLeft) dir = -1;
              else if (dir < 0 && !canPushLeft && canPushRight) dir = 1;
              it.x += dir * (overlapX + 2);
            }
          }
        }
      }

      for (const it of items) {
        if (iter < 16) {
          it.x += (it.prefX - it.x) * 0.04;
          it.y += (it.prefY - it.y) * 0.04;
        }
        const minCX = padX + it.w / 2;
        const maxCX = Math.max(minCX, W - padX - it.w / 2);
        const minCY = topSafe + it.h / 2;
        const maxCY = Math.max(minCY, bottomSafe - it.h / 2);
        it.x = clamp(it.x, minCX, maxCX);
        it.y = clamp(it.y, minCY, maxCY);
      }
    }

    for (const it of items) {
      const e = it.entry;
      // Final hard clamp in integer pixel coordinates so left >= padX and right <= W - padX
      const left = Math.round(clamp(it.x - it.w / 2, padX, Math.max(padX, W - padX - it.w)));
      const top = Math.round(clamp(it.y - it.h / 2, topSafe, Math.max(topSafe, bottomSafe - it.h)));

      const zIdx = e.isHero ? '8' : e.point.id === activeId ? '9' : e.isOracle ? '7' : '6';
      const tf = `translate3d(${left}px, ${top}px, 0)`;
      if (e.lastOpacity !== '1') {
        e.labelEl.dataset.shown = 'true';
        e.labelEl.style.opacity = '1';
        e.lastOpacity = '1';
      }
      if (e.lastZIndex !== zIdx) {
        e.labelEl.style.zIndex = zIdx;
        e.lastZIndex = zIdx;
      }
      if (e.lastTransform !== tf) {
        e.labelEl.style.transform = tf;
        e.lastTransform = tf;
      }

      const right = left + it.w;
      const bottom = top + it.h;
      lastLabelRects.set(e.point.id, { left, top, right, bottom });
      const cx = clamp(it.ax, left + 8, Math.max(left + 8, right - 8));
      const cy = clamp(it.ay, top, bottom);
      const dist = Math.hypot(cx - it.ax, cy - it.ay);

      if (e.isHero || e.point.id === activeId || dist > 14) {
        const x1 = cx.toFixed(1);
        const y1 = cy.toFixed(1);
        const x2 = it.ax.toFixed(1);
        const y2 = it.ay.toFixed(1);
        const op = e.isHero || e.point.id === activeId ? '0.85' : '0.45';
        const sig = `${x1},${y1},${x2},${y2},${op}`;
        if (e.lastLine !== sig) {
          e.leaderLine.dataset.shown = 'true';
          e.leaderLine.setAttribute('x1', x1);
          e.leaderLine.setAttribute('y1', y1);
          e.leaderLine.setAttribute('x2', x2);
          e.leaderLine.setAttribute('y2', y2);
          e.leaderLine.setAttribute('opacity', op);
          e.lastLine = sig;
        }
      } else if (e.lastLine !== 'hidden') {
        e.leaderLine.dataset.shown = 'false';
        e.leaderLine.setAttribute('opacity', '0');
        e.lastLine = 'hidden';
      }
    }

    updatePopoverPosition(W, H, isMobile);
  }

  // --- On-Demand Render Loop (Zero Idle Burn) ---
  let rafId: number | null = null;
  let lastFrameTime = performance.now();

  function cancelPendingRaf() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function renderNowSync() {
    if (state.disposed) return;
    updateDynamicWalls();
    renderScene();
    updateProjectedOverlays();
    state.needsRender = false;
  }

  function scheduleRender() {
    if (state.disposed) return;
    state.needsRender = true;
    if (state.isVisible && state.isIntersecting && rafId === null) {
      lastFrameTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  function tick(now: number) {
    rafId = null;
    if (state.disposed || !state.isVisible || !state.isIntersecting) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    let keepGoing = false;
    let snapControlsAfterStep = false;

    if (state.walkthroughPlaying && !prefersReducedMotion) {
      state.walkthroughTimeSec = Math.min(WALKTHROUGH_TOTAL_SEC, state.walkthroughTimeSec + dt);
      const frame = evaluateWalkthroughFrame(state.walkthroughTimeSec, activeVisiblePoints);
      applyWalkthroughFrameToScene(frame);
      const aspect = state.width / Math.max(1, state.height);
      const pose = sampleWalkthroughCamera(state.walkthroughTimeSec, aspect, walkthroughReplayFromPose);
      camera.position.copy(pose.pos);
      controls.target.copy(pose.target);

      const finished = state.walkthroughTimeSec >= WALKTHROUGH_TOTAL_SEC;
      if (finished) {
        state.walkthroughPlaying = false;
        walkthroughReplayFromPose = null;
        state.walkthroughStep = 3;
        state.walkthroughState = 'settled';
        state.walkthroughFocusId = null;
        snapControlsAfterStep = true;
        updateCrosshair();
        syncWalkthroughDomAndEmit();
      } else {
        const stepChanged = state.walkthroughStep !== frame.step;
        state.walkthroughStep = frame.step;
        state.walkthroughState = 'playing';
        state.walkthroughFocusId = frame.focusPointId;
        if (stepChanged) {
          updateCrosshair();
        }
        syncWalkthroughDomAndEmit();
        keepGoing = true;
      }
    } else if (state.walkthroughStepTransition) {
      const tr = state.walkthroughStepTransition;
      const raw = clamp((now - tr.startTime) / tr.duration, 0, 1);
      const frame = interpolateWalkthroughFrames(tr.fromFrame, tr.toFrame, raw);
      applyWalkthroughFrameToScene(frame);
      const pose = interpolateCameraPose(tr.fromCamera, tr.toCamera, easeInOutCubic(raw));
      camera.position.copy(pose.pos);
      controls.target.copy(pose.target);

      if (raw >= 1) {
        state.walkthroughStepTransition = null;
        state.walkthroughStep = tr.targetStep;
        state.walkthroughState =
          prefersReducedMotion ? 'reduced' : tr.targetStep === 3 ? 'settled' : 'paused';
        state.walkthroughFocusId = tr.toFrame.focusPointId;
        snapControlsAfterStep = true;
        updateCrosshair();
        syncWalkthroughDomAndEmit(true);
      } else {
        keepGoing = true;
      }
    } else if (state.camAnim) {
      const t = clamp((now - state.camAnim.startTime) / state.camAnim.duration, 0, 1);
      const e = easeInOutCubic(t);
      camera.position.lerpVectors(state.camAnim.fromPos, state.camAnim.toPos, e);
      controls.target.lerpVectors(state.camAnim.fromTarget, state.camAnim.toTarget, e);
      if (t >= 1) {
        state.camAnim = null;
        snapControlsAfterStep = true;
      } else {
        keepGoing = true;
      }
    } else if (
      state.autoOrbitEnabled &&
      !prefersReducedMotion &&
      !isDragging &&
      !state.hoveredId &&
      !state.frontierHover &&
      now > state.autoOrbitPausedUntil &&
      state.activePreset === 'hero'
    ) {
      state.orbitPhase += dt * 0.22;
      orbitOffsetTmp.copy(camera.position).sub(controls.target);
      orbitSphericalTmp.setFromVector3(orbitOffsetTmp);
      const baseTheta = Math.atan2(18.0, 19.4);
      const desiredTheta = baseTheta + Math.sin(state.orbitPhase) * 0.24;
      orbitSphericalTmp.theta += (desiredTheta - orbitSphericalTmp.theta) * Math.min(1, dt * 1.4);
      orbitOffsetTmp.setFromSpherical(orbitSphericalTmp);
      camera.position.copy(controls.target).add(orbitOffsetTmp);
      keepGoing = true;
    } else if (state.autoOrbitEnabled && !prefersReducedMotion && state.activePreset === 'hero') {
      // Do not burn RAF while paused on hover or drag; schedule a single timer once pause expires.
      if (
        !isDragging &&
        !state.hoveredId &&
        !state.frontierHover &&
        now <= state.autoOrbitPausedUntil &&
        orbitResumeTimer === null
      ) {
        const waitMs = Math.max(16, Math.ceil(state.autoOrbitPausedUntil - now));
        orbitResumeTimer = setTimeout(() => {
          orbitResumeTimer = null;
          if (!state.disposed && state.autoOrbitEnabled && !prefersReducedMotion) {
            scheduleRender();
          }
        }, waitMs);
      }
    }

    const activeId = state.hoveredId || state.pinnedId;
    for (const e of pointEntries) {
      const targetHover = e.point.id === activeId ? 1 : 0;
      const diff = targetHover - e.hoverMix;
      if (Math.abs(diff) > 0.004) {
        e.hoverMix += prefersReducedMotion ? diff : diff * Math.min(1, dt * 14);
        keepGoing = keepGoing || !prefersReducedMotion;
        shadowDirty = true;
      } else if (e.hoverMix !== targetHover) {
        e.hoverMix = targetHover;
        shadowDirty = true;
      }
      const hoverLift = e.pillarScale >= 0.99 ? 1 + e.hoverMix * 0.18 : 1;
      e.capGroup.scale.setScalar(e.capScale * hoverLift);

      const baseFootOp = e.isHero ? 0.34 : 0.22;
      const footHover = e.pillarScale >= 0.99 ? e.hoverMix * 0.36 : 0;
      (e.footPad.material as THREE.MeshBasicMaterial).opacity =
        RETRACTED_FOOTPAD_OPACITY +
        (baseFootOp - RETRACTED_FOOTPAD_OPACITY) * e.footPadMix +
        footHover;

      const emissiveLift = e.hoverMix * (theme.isDark ? 0.22 : 0.14);
      for (const mat of e.pillarMaterials) {
        mat.emissive.copy(mat.color);
        mat.emissiveIntensity = emissiveLift;
      }
    }

    // Frontier highlight: the beam thickens and its vellum curtain fades in while active.
    const frontierTarget = frontier && activeFrontier() ? 1 : 0;
    const frontierDiff = frontierTarget - state.frontierMix;
    if (Math.abs(frontierDiff) > 0.004) {
      state.frontierMix += prefersReducedMotion
        ? frontierDiff
        : frontierDiff * Math.min(1, dt * 13);
      keepGoing = keepGoing || !prefersReducedMotion;
      frontierDirty = true;
    } else if (state.frontierMix !== frontierTarget) {
      state.frontierMix = frontierTarget;
      frontierDirty = true;
    }
    if (frontierDirty && frontier) {
      frontier.update(state.frontierReveal, Math.max(state.frontierMix, state.frontierPulse));
      frontierDirty = false;
      // The shadow map only needs to catch up once the beam has settled at its new weight.
      if (state.frontierMix === frontierTarget) shadowDirty = true;
    }

    if (state.dampingFrames > 0 && !prefersReducedMotion) {
      state.dampingFrames -= 1;
      keepGoing = true;
    } else if (prefersReducedMotion) {
      state.dampingFrames = 0;
    }

    const controlsChanged = controls.update();
    if (snapControlsAfterStep) {
      controls.update();
    } else if (controlsChanged && !prefersReducedMotion) {
      keepGoing = true;
    }

    updateDynamicWalls();
    renderScene();
    updateProjectedOverlays();
    state.needsRender = false;

    if (keepGoing && state.isVisible && state.isIntersecting) {
      rafId = requestAnimationFrame(tick);
    }
  }

  // --- Observers (Resize, Intersection, Visibility, Palette Mutations) ---
  function handleResize() {
    if (state.disposed) return;
    const w = Math.max(container.clientWidth || root.clientWidth || 260, 260);
    const h = Math.max(container.clientHeight || root.clientHeight || 260, 260);
    if (w === state.width && h === state.height) return;

    state.width = w;
    state.height = h;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(computePixelRatio(w));
    renderer.setSize(w, h, false);
    renderer.domElement.style.touchAction = isCoarsePointer || w < 640 ? 'pan-y' : 'none';

    if (
      !state.camAnim &&
      !state.userHasOrbited &&
      !state.walkthroughPlaying &&
      !state.walkthroughStepTransition
    ) {
      const goal =
        state.activePreset === 'hero' && state.walkthroughStep < 3
          ? computeWalkthroughCameraPose(state.walkthroughStep, w / h)
          : computeCameraPreset(state.activePreset, w / h);
      camera.position.copy(goal.pos);
      controls.target.copy(goal.target);
      controls.update();
      controls.update();
    }
    overlayMetricsDirty = true;
    if (frontier) {
      frontier.setThickness(frontierThickness());
      frontier.update(state.frontierReveal, Math.max(state.frontierMix, state.frontierPulse));
      shadowDirty = true;
    }
    // Render synchronously after setSize() because resizing clears the WebGL drawing buffer;
    // waiting for rAF would paint a visible blank flash frame.
    if (state.isVisible) {
      renderNowSync();
    } else {
      state.needsRender = true;
    }
  }

  const resizeObserver = new ResizeObserver(() => handleResize());
  resizeObserver.observe(container);

  function hasActiveAnimation(): boolean {
    return Boolean(
      state.needsRender ||
        (state.walkthroughPlaying && !prefersReducedMotion) ||
        state.walkthroughStepTransition !== null ||
        state.camAnim !== null ||
        (state.autoOrbitEnabled && !prefersReducedMotion) ||
        state.dampingFrames > 0,
    );
  }

  function tryStartAutoWalkthrough(): boolean {
    if (
      meetsAutoplayRatio &&
      state.isVisible &&
      !hasAutoWalkthroughStarted &&
      autoWalkthroughEnabled &&
      !prefersReducedMotion &&
      state.walkthroughState === 'idle'
    ) {
      hasAutoWalkthroughStarted = true;
      playWalkthrough();
      return true;
    }
    return false;
  }

  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      state.isIntersecting = entry.isIntersecting;
      meetsAutoplayRatio = entry.isIntersecting && entry.intersectionRatio >= 0.25;
      if (!entry.isIntersecting) {
        cancelPendingRaf();
        return;
      }
      if (tryStartAutoWalkthrough()) return;
      if (state.isVisible && hasActiveAnimation()) {
        scheduleRender();
      }
    },
    { threshold: [0, 0.25] },
  );
  intersectionObserver.observe(root);

  const onVisibilityChange = () => {
    state.isVisible = document.visibilityState !== 'hidden';
    if (!state.isVisible) {
      cancelPendingRaf();
      return;
    }
    if (tryStartAutoWalkthrough()) return;
    if (state.isIntersecting && hasActiveAnimation()) {
      scheduleRender();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const onReducedMotionChange = (ev: MediaQueryListEvent) => {
    prefersReducedMotion = ev.matches;
    controls.enableDamping = !prefersReducedMotion;
    if (prefersReducedMotion) {
      hasAutoWalkthroughStarted = true;
      state.autoOrbitEnabled = false;
      state.camAnim = null;
      state.walkthroughPlaying = false;
      state.walkthroughStepTransition = null;
      state.pausedStepTransition = null;
      walkthroughReplayFromPose = null;
      state.dampingFrames = 0;
      cancelPendingRaf();
      if (orbitResumeTimer !== null) {
        clearTimeout(orbitResumeTimer);
        orbitResumeTimer = null;
      }
      const targetStep: WalkthroughStepIndex =
        state.walkthroughState === 'paused' ? state.walkthroughStep : 3;
      setWalkthroughStep(targetStep, false);
    } else {
      if (state.walkthroughState === 'reduced') {
        state.walkthroughState = state.walkthroughStep === 3 ? 'settled' : 'paused';
        syncWalkthroughDomAndEmit(true);
      }
    }
  };
  reducedMotionQuery?.addEventListener?.('change', onReducedMotionChange);

  const onContextLost = (ev: Event) => {
    ev.preventDefault();
    cancelPendingRaf();
    options.onContextLost?.();
  };
  const onContextRestored = () => {
    shadowDirty = true;
    options.onContextRestored?.();
    if (prefersReducedMotion) {
      renderNowSync();
    } else {
      scheduleRender();
    }
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  const themeObserver = new MutationObserver(() => syncTheme());
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-palette', 'data-surface'],
  });

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => {
      if (state.disposed) return;
      overlayMetricsDirty = true;
      updateProjectedOverlays();
    });
  }

  // Initial build + single synchronous static paint (zero idle rAF before viewport trigger)
  try {
    applyThemeToStage();
    buildDatasetScene(state.datasetKey, true);
    renderNowSync();
  } catch (err) {
    dispose();
    throw err;
  }

  function dispose() {
    if (state.disposed) return;
    state.disposed = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    clearAllLingerTimers();
    popoverEl = null;
    if (orbitResumeTimer !== null) {
      clearTimeout(orbitResumeTimer);
      orbitResumeTimer = null;
    }
    resizeObserver.disconnect();
    intersectionObserver.disconnect();
    themeObserver.disconnect();
    reducedMotionQuery?.removeEventListener?.('change', onReducedMotionChange);
    renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
    renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    canvasWrap.removeEventListener('pointerdown', onPointerDown);
    canvasWrap.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    canvasWrap.removeEventListener('pointerleave', onPointerLeave);
    canvasWrap.removeEventListener('wheel', onWheel);
    document.removeEventListener('keydown', onDocumentKeyDown);
    document.removeEventListener('click', onDocumentClick);
    controls.removeEventListener('start', onControlStart);
    controls.removeEventListener('change', onControlChange);
    controls.dispose();
    clearDatasetScene();

    keyLight.shadow.map?.dispose();
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const textured = m as THREE.MeshStandardMaterial;
          textured.map?.dispose();
          textured.alphaMap?.dispose();
          m.dispose();
        }
      }
    });

    renderer.dispose();
    root.remove();
  }

  return {
    playWalkthrough,
    pauseWalkthrough,
    setWalkthroughStep,
    setCameraPreset,
    setDataset,
    setHiddenPointIds,
    setLabelMode,
    setAutoOrbit,
    selectPoint,
    closePopover,
    focusPointLabel,
    syncPopoverElement,
    getPointColor,
    resetView,
    syncTheme,
    getState: () => ({
      dataset: state.datasetKey,
      preset: state.activePreset,
      labelMode: state.labelMode,
      autoOrbit: state.autoOrbitEnabled,
      selectedPointId: state.pinnedId,
      hoveredPointId: state.hoveredId,
      popoverPointId: state.popoverPointId,
      frontierActive: Boolean(state.frontierHover ?? state.frontierPinned),
      walkthroughStep: state.walkthroughStep,
      walkthroughState: state.walkthroughState,
    }),
    dispose,
  };
}
