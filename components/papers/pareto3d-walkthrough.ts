import * as THREE from 'three';
import {
  describeFrontier,
  shortPointName,
  type ParetoDataset,
  type ParetoPoint,
} from '@/lib/papers/context-folding-data';

export type WalkthroughStepIndex = 0 | 1 | 2 | 3;
export type WalkthroughLifecycleState = 'idle' | 'playing' | 'paused' | 'settled' | 'reduced';
export type WalkthroughGroup = 'A' | 'B' | 'C';

export const WALKTHROUGH_BEAT_DURATION_SEC = 2.2;
export const WALKTHROUGH_TOTAL_SEC = 8.8;
export const WALKTHROUGH_BEAT_STARTS: readonly [number, number, number, number] = [
  0.0, 2.2, 4.4, 6.6,
];
export const WALKTHROUGH_BEAT_SETTLE_TIMES: readonly [number, number, number, number] = [
  2.199, 4.399, 6.599, 8.8,
];
export const WALKTHROUGH_CALLOUT_SCALE_THRESHOLD = 0.55;
export const WALKTHROUGH_STEP_TRANSITION_MS = 800;

export const RETRACTED_PILLAR_SCALE = 0.015;
export const RETRACTED_FOOTPAD_OPACITY = 0.06;
export const HERO_GUIDES_MAX_OPACITY = 0.45;
export const BEAT2_BASELINE_DIM_OPACITY = 0.35;

export type CameraPose = {
  pos: THREE.Vector3;
  target: THREE.Vector3;
};

export type WalkthroughAnchors = {
  oracle: ParetoPoint | null;
  hero: ParetoPoint | null;
  primaryBaseline: ParetoPoint | null;
  lowestBaseline: ParetoPoint | null;
  beatFocusIds: readonly [string | null, string | null, string | null, null];
  beatCalloutIds: readonly [readonly string[], readonly string[], readonly string[], readonly string[]];
};

export type WalkthroughFrame = {
  step: WalkthroughStepIndex;
  pillarScales: Map<string, number>;
  capScales: Map<string, number>;
  pillarOpacities: Map<string, number>;
  footPadMix: Map<string, number>;
  heroGuidesOpacity: number;
  frontierReveal: number;
  frontierPulse: number;
  focusPointId: string | null;
};

export type WalkthroughStepCopy = {
  step: WalkthroughStepIndex;
  indexLabel: string;
  buttonLabel: string;
  caption: string;
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function classifyWalkthroughGroup(point: Pick<ParetoPoint, 'group'>): WalkthroughGroup {
  if (point.group === 'oracle' || point.group === 'ol') return 'A';
  if (point.group === 'baseline') return 'B';
  if (point.group === 'ours' || point.group === 'ablation') return 'C';
  return 'B';
}

export function stepForWalkthroughTime(tSec: number): WalkthroughStepIndex {
  if (tSec < WALKTHROUGH_BEAT_STARTS[1]) return 0;
  if (tSec < WALKTHROUGH_BEAT_STARTS[2]) return 1;
  if (tSec < WALKTHROUGH_BEAT_STARTS[3]) return 2;
  return 3;
}

function uniqueIds(ids: readonly (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function selectWalkthroughAnchors(points: readonly ParetoPoint[]): WalkthroughAnchors {
  const oracle =
    points.find((p) => p.id === 'full_kv') ??
    points.find((p) => p.group === 'oracle') ??
    points.find((p) => classifyWalkthroughGroup(p) === 'A') ??
    null;

  const frontier = describeFrontier(points);
  const frontierOurs = frontier.methods.filter((p) => classifyWalkthroughGroup(p) === 'C');
  const hero =
    frontierOurs.find((p) => p.hero) ??
    frontierOurs[0] ??
    points.find((p) => p.hero) ??
    points.find((p) => p.group === 'ours') ??
    points[0] ??
    null;

  const baselines = points.filter((p) => classifyWalkthroughGroup(p) === 'B');
  const scoreOf = (p: ParetoPoint) => p.macro ?? (p.retr + p.agg) / 2;

  const primaryBaseline =
    baselines.find((p) => p.id === 'h2o_q4_replay') ??
    baselines.find((p) => p.id === 'h2o_q4') ??
    baselines.find((p) => p.id === 'h2o_age_norm') ??
    [...baselines].sort((a, b) => scoreOf(b) - scoreOf(a) || a.id.localeCompare(b.id))[0] ??
    null;

  const otherBaselines = baselines.filter((p) => p.id !== primaryBaseline?.id);
  const lowestBaseline =
    otherBaselines.find((p) => p.id === 'h2o_q4_noreplay') ??
    [...otherBaselines].sort(
      (a, b) => a.retr + a.agg - (b.retr + b.agg) || a.id.localeCompare(b.id),
    )[0] ??
    null;

  // Beat 1 direct-labels baselines alongside Full KV (up to 4 baselines so collision solver stays clean)
  const beat1BaselineIds = uniqueIds([
    primaryBaseline?.id,
    lowestBaseline?.id,
    ...baselines.slice(0, 4).map((b) => b.id),
  ]).slice(0, 4);

  // Beat 3 ("Explore all") surfaces up to 6 key points (all 5 default points on 16K confirm, collision-safe on 16-method sweeps)
  const beat3AllIds = uniqueIds([
    oracle?.id,
    hero?.id,
    ...frontier.methods.map((p) => p.id),
    ...beat1BaselineIds,
    ...points.map((p) => p.id),
  ]).slice(0, 6);

  const beatFocusIds: readonly [string | null, string | null, string | null, null] = [
    oracle?.id ?? null,
    primaryBaseline?.id ?? oracle?.id ?? null,
    hero?.id ?? null,
    null,
  ];

  const beatCalloutIds: readonly [
    readonly string[],
    readonly string[],
    readonly string[],
    readonly string[],
  ] = [
    uniqueIds([oracle?.id]),
    uniqueIds([oracle?.id, ...beat1BaselineIds]),
    uniqueIds([oracle?.id, hero?.id, ...frontierOurs.map((p) => p.id)]),
    beat3AllIds,
  ];

  return {
    oracle,
    hero,
    primaryBaseline,
    lowestBaseline,
    beatFocusIds,
    beatCalloutIds,
  };
}

export function computeHeroDistScale(aspect: number): number {
  const safeAspect = Math.max(0.25, aspect);
  // Tighter ~1.12x architectural framing across desktop & mobile viewports.
  if (safeAspect < 0.85) {
    return clamp(1.14 / Math.pow(safeAspect, 0.5), 1.18, 1.68);
  }
  if (safeAspect < 1.15) {
    return clamp(1.04 / Math.pow(safeAspect, 0.4), 1.0, 1.2);
  }
  if (safeAspect < 1.45) {
    return clamp(1.06 / safeAspect, 0.85, 1.0);
  }
  return 0.85;
}

export function computeHeroCameraPose(aspect: number): CameraPose {
  const distScale = computeHeroDistScale(aspect);
  return {
    pos: new THREE.Vector3(18.0 * distScale, 13.4 * distScale, 19.4 * distScale),
    target: new THREE.Vector3(0.05, aspect < 1.05 ? 3.15 : 2.75, -0.05),
  };
}

export function computeWalkthroughCameraPose(
  step: WalkthroughStepIndex,
  aspect: number,
): CameraPose {
  const hero = computeHeroCameraPose(aspect);
  if (step === 3) {
    return hero;
  }

  const offset = hero.pos.clone().sub(hero.target);
  const sph = new THREE.Spherical().setFromVector3(offset);
  const baseHeroTheta = sph.theta;
  const baseHeroPhi = sph.phi;
  const heroDist = sph.radius;
  const heroTargetY = hero.target.y;

  const sphericalPose = (
    radius: number,
    phi: number,
    theta: number,
    target: THREE.Vector3,
  ): CameraPose => {
    const pos = new THREE.Vector3()
      .setFromSpherical(new THREE.Spherical(radius, clamp(phi, 0.08, Math.PI * 0.48), theta))
      .add(target);
    return { pos, target };
  };

  if (step === 0) {
    return sphericalPose(
      heroDist * 1.02,
      baseHeroPhi + 0.02,
      baseHeroTheta - 0.18,
      new THREE.Vector3(-1.3, heroTargetY, -0.28),
    );
  }
  if (step === 1) {
    return sphericalPose(
      heroDist * 1.0,
      baseHeroPhi,
      baseHeroTheta + 0.16,
      new THREE.Vector3(0.9, heroTargetY * 0.9, 0.2),
    );
  }
  // Beat 2: tighter close-up on the elevated folding ridge while keeping the front floor corner and "0" tick clear of the bottom frame.
  return sphericalPose(
    heroDist * 0.955,
    baseHeroPhi - 0.05,
    baseHeroTheta + 0.08,
    new THREE.Vector3(0.35, heroTargetY * 0.95, -0.05),
  );
}

export function interpolateCameraPose(from: CameraPose, to: CameraPose, alpha: number): CameraPose {
  const t = clamp(alpha, 0, 1);
  return {
    pos: from.pos.clone().lerp(to.pos, t),
    target: from.target.clone().lerp(to.target, t),
  };
}

export function sampleWalkthroughCamera(
  tSec: number,
  aspect: number,
  replayFromPose?: CameraPose | null,
): CameraPose {
  const t = clamp(tSec, 0, WALKTHROUGH_TOTAL_SEC);
  const pose0 = computeWalkthroughCameraPose(0, aspect);
  if (t < WALKTHROUGH_BEAT_STARTS[1]) {
    if (replayFromPose && t < 0.45) {
      return interpolateCameraPose(replayFromPose, pose0, easeInOutCubic(t / 0.45));
    }
    return pose0;
  }

  const pose1 = computeWalkthroughCameraPose(1, aspect);
  if (t < WALKTHROUGH_BEAT_STARTS[2]) {
    const u = easeInOutCubic(clamp((t - WALKTHROUGH_BEAT_STARTS[1]) / 0.75, 0, 1));
    return interpolateCameraPose(pose0, pose1, u);
  }

  const pose2 = computeWalkthroughCameraPose(2, aspect);
  if (t < WALKTHROUGH_BEAT_STARTS[3]) {
    const u = easeInOutCubic(clamp((t - WALKTHROUGH_BEAT_STARTS[2]) / 0.75, 0, 1));
    return interpolateCameraPose(pose1, pose2, u);
  }

  const pose3 = computeWalkthroughCameraPose(3, aspect);
  const u = easeInOutCubic(clamp((t - WALKTHROUGH_BEAT_STARTS[3]) / 0.68, 0, 1));
  return interpolateCameraPose(pose2, pose3, u);
}

export function evaluateWalkthroughFrame(
  tSec: number,
  points: readonly ParetoPoint[],
): WalkthroughFrame {
  const t = clamp(tSec, 0, WALKTHROUGH_TOTAL_SEC);
  const step = stepForWalkthroughTime(t);
  const anchors = selectWalkthroughAnchors(points);

  const pillarScales = new Map<string, number>();
  const capScales = new Map<string, number>();
  const pillarOpacities = new Map<string, number>();
  const footPadMix = new Map<string, number>();

  const groupBIds = points
    .filter((p) => classifyWalkthroughGroup(p) === 'B')
    .map((p) => p.id);
  const groupCIds = points
    .filter((p) => classifyWalkthroughGroup(p) === 'C')
    .sort((a, b) => Number(b.hero) - Number(a.hero) || a.id.localeCompare(b.id))
    .map((p) => p.id);

  // Beat 2 dims baselines (~0.35 opacity) to spotlight the folding ridge; Beat 3 restores full opacity.
  let baselineOpacity = 1;
  if (t >= WALKTHROUGH_BEAT_STARTS[2] && t < WALKTHROUGH_BEAT_STARTS[3]) {
    const dimIn = easeInOutCubic(clamp((t - WALKTHROUGH_BEAT_STARTS[2]) / 0.45, 0, 1));
    baselineOpacity = 1 - (1 - BEAT2_BASELINE_DIM_OPACITY) * dimIn;
  } else if (t >= WALKTHROUGH_BEAT_STARTS[3]) {
    const dimOut = easeInOutCubic(clamp((t - WALKTHROUGH_BEAT_STARTS[3]) / 0.45, 0, 1));
    baselineOpacity = BEAT2_BASELINE_DIM_OPACITY + (1 - BEAT2_BASELINE_DIM_OPACITY) * dimOut;
  }

  for (const pt of points) {
    const grp = classifyWalkthroughGroup(pt);
    let raw = 0;

    if (grp === 'A') {
      raw = clamp(t / 0.7, 0, 1);
    } else if (grp === 'B') {
      const idxB = Math.max(0, groupBIds.indexOf(pt.id));
      const staggerB =
        groupBIds.length > 1 ? (idxB / (groupBIds.length - 1)) * 0.1 : 0;
      const tLocal = t - WALKTHROUGH_BEAT_STARTS[1];
      raw = clamp((tLocal - (0.15 + staggerB)) / 0.7, 0, 1);
    } else {
      const idxC = Math.max(0, groupCIds.indexOf(pt.id));
      const staggerC =
        groupCIds.length > 1 ? (idxC / (groupCIds.length - 1)) * 0.08 : 0;
      const tLocal = t - WALKTHROUGH_BEAT_STARTS[2];
      raw = clamp((tLocal - staggerC) / 0.68, 0, 1);
    }

    const eased = easeOutCubic(raw);
    const scaleY = raw <= 0 ? RETRACTED_PILLAR_SCALE : 0.02 + 0.98 * eased;
    const capScale = raw <= 0 ? RETRACTED_PILLAR_SCALE : 0.35 + 0.65 * eased;

    pillarScales.set(pt.id, scaleY);
    capScales.set(pt.id, capScale);
    pillarOpacities.set(pt.id, grp === 'B' ? baselineOpacity : 1);
    footPadMix.set(pt.id, eased);
  }

  let heroGuidesOpacity = 0;
  let frontierReveal = 0;
  let frontierPulse = 0;

  if (t >= WALKTHROUGH_BEAT_STARTS[3]) {
    heroGuidesOpacity = HERO_GUIDES_MAX_OPACITY;
    frontierReveal = 1;
    frontierPulse = 0;
  } else if (t >= WALKTHROUGH_BEAT_STARTS[2]) {
    const tLocal = t - WALKTHROUGH_BEAT_STARTS[2];
    const guideRaw = clamp((tLocal - 0.35) / 0.55, 0, 1);
    heroGuidesOpacity = HERO_GUIDES_MAX_OPACITY * easeOutCubic(guideRaw);

    const revealRaw = clamp((tLocal - 0.55) / 0.8, 0, 1);
    frontierReveal = easeInOutCubic(revealRaw);

    if (tLocal >= 1.05 && tLocal <= 2.05) {
      const pulsePhase = clamp((tLocal - 1.05) / 1.0, 0, 1);
      frontierPulse = 0.3 * Math.sin(pulsePhase * Math.PI);
    }
  }

  return {
    step,
    pillarScales,
    capScales,
    pillarOpacities,
    footPadMix,
    heroGuidesOpacity,
    frontierReveal,
    frontierPulse,
    focusPointId: anchors.beatFocusIds[step],
  };
}

export function evaluateSettledBeatFrame(
  step: WalkthroughStepIndex,
  points: readonly ParetoPoint[],
): WalkthroughFrame {
  return evaluateWalkthroughFrame(WALKTHROUGH_BEAT_SETTLE_TIMES[step], points);
}

export function interpolateWalkthroughFrames(
  from: WalkthroughFrame,
  to: WalkthroughFrame,
  alpha: number,
): WalkthroughFrame {
  const u = easeInOutCubic(clamp(alpha, 0, 1));
  const pillarScales = new Map<string, number>();
  const capScales = new Map<string, number>();
  const pillarOpacities = new Map<string, number>();
  const footPadMix = new Map<string, number>();

  for (const [id, toScale] of to.pillarScales.entries()) {
    const fromScale = from.pillarScales.get(id) ?? RETRACTED_PILLAR_SCALE;
    pillarScales.set(id, fromScale + (toScale - fromScale) * u);

    const fromCap = from.capScales.get(id) ?? RETRACTED_PILLAR_SCALE;
    const toCap = to.capScales.get(id) ?? 1;
    capScales.set(id, fromCap + (toCap - fromCap) * u);

    const fromOp = from.pillarOpacities.get(id) ?? 1;
    const toOp = to.pillarOpacities.get(id) ?? 1;
    pillarOpacities.set(id, fromOp + (toOp - fromOp) * u);

    const fromPad = from.footPadMix.get(id) ?? 0;
    const toPad = to.footPadMix.get(id) ?? 1;
    footPadMix.set(id, fromPad + (toPad - fromPad) * u);
  }

  return {
    step: to.step,
    pillarScales,
    capScales,
    pillarOpacities,
    footPadMix,
    heroGuidesOpacity:
      from.heroGuidesOpacity + (to.heroGuidesOpacity - from.heroGuidesOpacity) * u,
    frontierReveal: from.frontierReveal + (to.frontierReveal - from.frontierReveal) * u,
    frontierPulse: from.frontierPulse + (to.frontierPulse - from.frontierPulse) * u,
    focusPointId: to.focusPointId,
  };
}

function formatLengthLabel(length?: number): string {
  if (!length) return 'long-context';
  if (length >= 1024 && length % 1024 === 0) return `${length / 1024}K`;
  return `${length}-token`;
}

export function formatMib(memMib: number): string {
  const rounded2 = memMib.toFixed(2);
  return rounded2.endsWith('0') ? memMib.toFixed(1) : rounded2;
}

export function getWalkthroughSteps(
  datasetKey: string,
  dataset: ParetoDataset,
  totalDatasets: number,
  visiblePoints?: readonly ParetoPoint[],
): readonly WalkthroughStepCopy[] {
  const pts = visiblePoints && visiblePoints.length > 0 ? visiblePoints : dataset.points;
  const isDefault16kConfirm = datasetKey === 'qwen2_5_3b_16k_confirm';
  const step1Label = isDefault16kConfirm ? 'Eviction at 8x' : 'Baselines';

  const anchors = selectWalkthroughAnchors(pts);
  const frontier = describeFrontier(pts);
  const frontierOurs = frontier.methods.filter((p) => classifyWalkthroughGroup(p) === 'C');
  const frontierBaselines = frontier.methods.filter((p) => classifyWalkthroughGroup(p) === 'B');
  const lengthLabel = formatLengthLabel(dataset.length);
  const oracle = anchors.oracle;
  const primary = anchors.primaryBaseline;
  const lowest = anchors.lowestBaseline;

  // Beat 0: Full KV reference
  const caption0 =
    isDefault16kConfirm && oracle
      ? 'Full KV baseline. Uncompressed BF16 Full KV (1.00x, 576.0 MiB) sets the 16K reference ceiling at 89.1% retrieval and 88.7% aggregation (0.843 M4C).'
      : oracle
        ? `Full KV baseline. Uncompressed BF16 Full KV (${oracle.comp.toFixed(2)}x, ${formatMib(oracle.memMib)} MiB) sets the ${lengthLabel} reference ceiling at ${oracle.retr.toFixed(1)}% retrieval and ${oracle.agg.toFixed(1)}% aggregation${oracle.macro != null ? ` (${(oracle.macro / 100).toFixed(3)} macro)` : ''}.`
        : `Full KV baseline. Uncompressed BF16 storage sets the ${lengthLabel} reference ceiling before compression.`;

  // Beat 1: Baselines (neutral, verified direction across all datasets!)
  let caption1: string;
  if (isDefault16kConfirm && primary && lowest) {
    caption1 = `Eviction drop-off. Under the 12.5% target cap (72.00 MiB, 8.00x), ${shortPointName(lowest)} scores ${lowest.retr.toFixed(1)}% retrieval without replay, while ${shortPointName(primary)} records ${primary.retr.toFixed(1)}% retrieval and ${primary.agg.toFixed(1)}% aggregation with a matched replay log.`;
  } else if (primary && lowest) {
    caption1 = `Matched-cap baselines. Around ${primary.comp.toFixed(2)}x (${formatMib(primary.memMib)} MiB), ${shortPointName(primary)} records ${primary.retr.toFixed(1)}% retrieval and ${primary.agg.toFixed(1)}% aggregation, while ${shortPointName(lowest)} records ${lowest.retr.toFixed(1)}% retrieval and ${lowest.agg.toFixed(1)}% aggregation.`;
  } else if (primary) {
    caption1 = `Matched-cap baseline. At ${primary.comp.toFixed(2)}x (${formatMib(primary.memMib)} MiB), ${shortPointName(primary)} records ${primary.retr.toFixed(1)}% retrieval and ${primary.agg.toFixed(1)}% aggregation${primary.macro != null ? ` (${primary.macro.toFixed(1)}% macro)` : ''}.`;
  } else {
    caption1 = `Matched-cap baselines. Under the same ${lengthLabel} session byte cap, eviction and merging baselines trade retrieval and aggregation.`;
  }

  // Beat 2: Dynamically derived from describeFrontier(visiblePoints) so enabled variants (e.g. CF-Phase) are always narrated accurately!
  let caption2: string;
  if (frontierOurs.length > 0) {
    const lead = frontierOurs.find((p) => p.hero) ?? frontierOurs[0];
    const coFrontier = frontierOurs.filter((p) => p.id !== lead.id);
    const budgetText = isDefault16kConfirm
      ? `71.99 MiB nominal allocation (${lead.comp.toFixed(2)}x, 72.00 MiB cap)`
      : `${formatMib(lead.memMib)} MiB (${lead.comp.toFixed(2)}x) budget`;

    if (coFrontier.length > 0) {
      const peerNames = coFrontier.map((p) => shortPointName(p)).join(' and ');
      caption2 = `Context Folding ridge. Under the ${budgetText}, ${shortPointName(lead)} reaches ${lead.retr.toFixed(1)}% retrieval and ${lead.agg.toFixed(1)}% aggregation alongside ${peerNames} on the active 3D Pareto frontier.`;
    } else if (frontierBaselines.length > 0) {
      const bl = frontierBaselines[0];
      caption2 = `Context Folding ridge. Under the ${budgetText}, ${shortPointName(lead)} reaches ${lead.retr.toFixed(1)}% retrieval and ${lead.agg.toFixed(1)}% aggregation, sharing the active 3D frontier with ${shortPointName(bl)} (${bl.retr.toFixed(1)}% retrieval, ${bl.agg.toFixed(1)}% aggregation).`;
    } else {
      caption2 = `Context Folding ridge. Under the ${budgetText}, ${shortPointName(lead)} reaches ${lead.retr.toFixed(1)}% retrieval and ${lead.agg.toFixed(1)}% aggregation, forming the active 3D Pareto frontier.`;
    }
  } else if (anchors.hero) {
    const h = anchors.hero;
    caption2 = `Context Folding ridge. Under the ${formatMib(h.memMib)} MiB (${h.comp.toFixed(2)}x) budget, ${shortPointName(h)} records ${h.retr.toFixed(1)}% retrieval and ${h.agg.toFixed(1)}% aggregation.`;
  } else {
    caption2 = `Context Folding ridge. Context Folding balances compression, retrieval, and aggregation along the 3D frontier.`;
  }

  const frontierSummary =
    frontier.methods.length > 0
      ? ` Active frontier (${frontier.countLabel}): ${frontier.methods.map(shortPointName).join(', ')}.`
      : '';
  const caption3 = `Drag to orbit, click any pillar or the frontier ridge to inspect tradeoffs, or use the dataset bar above the plot to switch across ${totalDatasets} datasets.${frontierSummary}`;

  return [
    { step: 0, indexLabel: '1', buttonLabel: 'Full KV', caption: caption0 },
    { step: 1, indexLabel: '2', buttonLabel: step1Label, caption: caption1 },
    { step: 2, indexLabel: '3', buttonLabel: 'Folding ridge', caption: caption2 },
    { step: 3, indexLabel: '4', buttonLabel: 'Explore all', caption: caption3 },
  ];
}
