// Shared pure state definitions and deterministic math for the /papers and
// /models dynamic typography mastheads. Uses only the bundled variable fonts
// (Cormorant Garamond 300-700 and Inter 100-900) so every glyph renders
// locally with zero network requests and zero tofu fallback.
// Never calls Math.random().

export type MastheadFontRole = 'display' | 'body';

export type PaperFaceSpec = {
  index: number;
  pips: 1 | 2 | 3 | 4 | 5 | 6;
  id: string;
  code: string;
  label: string;
  fontRole: MastheadFontRole;
  weight: number;
  tracking: string;
  scale: number;
};

// Six editorial typesetting faces mirroring the six faces of the homepage die.
// Scales are optically calibrated across Cormorant Garamond and Inter so all
// six states share harmonious cap-height inside a fixed-height masthead box.
export const PAPER_FACES: readonly PaperFaceSpec[] = [
  {
    index: 0,
    pips: 1,
    id: 'folio-serif',
    code: '01/06',
    label: 'Folio Serif',
    fontRole: 'display',
    weight: 400,
    tracking: '-0.032em',
    scale: 1,
  },
  {
    index: 1,
    pips: 2,
    id: 'fine-hairline',
    code: '02/06',
    label: 'Fine Hairline',
    fontRole: 'display',
    weight: 300,
    tracking: '0.014em',
    scale: 1.03,
  },
  {
    index: 2,
    pips: 3,
    id: 'lead-specimen',
    code: '03/06',
    label: 'Lead Specimen',
    fontRole: 'display',
    weight: 700,
    tracking: '-0.04em',
    scale: 0.97,
  },
  {
    index: 3,
    pips: 4,
    id: 'swiss-hairline',
    code: '04/06',
    label: 'Swiss Hairline',
    fontRole: 'body',
    weight: 200,
    tracking: '-0.044em',
    scale: 0.77,
  },
  {
    index: 4,
    pips: 5,
    id: 'monograph-sans',
    code: '05/06',
    label: 'Monograph Sans',
    fontRole: 'body',
    weight: 500,
    tracking: '-0.052em',
    scale: 0.75,
  },
  {
    index: 5,
    pips: 6,
    id: 'archival-roman',
    code: '06/06',
    label: 'Archival Roman',
    fontRole: 'display',
    weight: 500,
    tracking: '0.042em',
    scale: 0.96,
  },
] as const;

// 3x3 pip positions (slots 1..9) matching components/Die.tsx exactly.
export const PAPER_PIP_SLOTS: Record<PaperFaceSpec['pips'], readonly number[]> = {
  1: [5],
  2: [1, 9],
  3: [1, 5, 9],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
};

// 0 = pruned/zero weight, 1 = active ink weight, 2 = focal accent attention head.
export type WeightCellLevel = 0 | 1 | 2;

export type ModelStateSpec = {
  index: number;
  id: string;
  precision: string;
  label: string;
  fontRole: MastheadFontRole;
  weight: number;
  tracking: string;
  scale: number;
  // Quantization coarseness multiplier during the decode forward pass.
  quantPitch: 2 | 3 | 4;
  // 3x3 miniature weight-matrix pattern encoded in the colophon emblem.
  matrix: readonly [
    WeightCellLevel, WeightCellLevel, WeightCellLevel,
    WeightCellLevel, WeightCellLevel, WeightCellLevel,
    WeightCellLevel, WeightCellLevel, WeightCellLevel,
  ];
};

// Six AI-model inference & quantization states for the /models masthead.
// State 0 uses Cormorant Garamond 400 so initial SSR paint harmonizes seamlessly
// with the ivory letterhead on / and /papers.
export const MODEL_STATES: readonly ModelStateSpec[] = [
  {
    index: 0,
    id: 'fp16-greedy',
    precision: 'FP16',
    label: 'Greedy Decode',
    fontRole: 'display',
    weight: 400,
    tracking: '-0.03em',
    scale: 1,
    quantPitch: 2,
    matrix: [1, 0, 1, 0, 2, 0, 1, 0, 1],
  },
  {
    index: 1,
    id: 'int8-quantized',
    precision: 'INT8',
    label: 'Quantized Grid',
    fontRole: 'body',
    weight: 600,
    tracking: '-0.052em',
    scale: 0.75,
    quantPitch: 3,
    matrix: [1, 1, 0, 1, 2, 1, 0, 1, 1],
  },
  {
    index: 2,
    id: 'bf16-dense',
    precision: 'BF16',
    label: 'Dense Attention',
    fontRole: 'body',
    weight: 400,
    tracking: '-0.044em',
    scale: 0.77,
    quantPitch: 2,
    matrix: [1, 1, 1, 1, 2, 1, 1, 1, 1],
  },
  {
    index: 3,
    id: 'topk-sparse',
    precision: 'TOP-K',
    label: 'Sparse Routing',
    fontRole: 'body',
    weight: 200,
    tracking: '-0.034em',
    scale: 0.78,
    quantPitch: 3,
    matrix: [2, 0, 0, 0, 1, 0, 0, 0, 2],
  },
  {
    index: 4,
    id: 'fp4-pruned',
    precision: 'FP4',
    label: 'Pruned Weights',
    fontRole: 'display',
    weight: 300,
    tracking: '0.012em',
    scale: 1.03,
    quantPitch: 4,
    matrix: [1, 0, 2, 0, 0, 0, 2, 0, 1],
  },
  {
    index: 5,
    id: 'beam-converged',
    precision: 'BEAM',
    label: 'Converged Output',
    fontRole: 'display',
    weight: 600,
    tracking: '-0.034em',
    scale: 0.98,
    quantPitch: 2,
    matrix: [2, 1, 0, 1, 2, 1, 0, 1, 2],
  },
] as const;

// Verified Inter Latin glyphs used for discrete logit-sampling ticks on /models.
export const MODEL_LOGIT_GLYPHS = ['0', '1', '·', '+', ':', '/', '×', '-'] as const;

export function nextCyclicIndex(current: number, length: number): number {
  if (length <= 0) return 0;
  return ((current % length) + length + 1) % length;
}

export function deterministicLogitGlyph(glyphIndex: number, step: number, salt: number): string {
  const idx = Math.abs(glyphIndex * 19 + step * 11 + salt * 7 + 3) % MODEL_LOGIT_GLYPHS.length;
  return MODEL_LOGIT_GLYPHS[idx];
}

// Pure timing schedule for autoregressive token decoding on /models.
export const MODEL_DECODE_TIMING = {
  tokenStaggerMs: 68,
  tokenDurationMs: 320,
} as const;

export function modelDecodeTotalMs(glyphCount: number): number {
  if (glyphCount <= 0) return 0;
  return (glyphCount - 1) * MODEL_DECODE_TIMING.tokenStaggerMs + MODEL_DECODE_TIMING.tokenDurationMs;
}

// Quantization step level for a single glyph at normalized local progress t in [0, 1].
// Steps cleanly from coarse quantized blocks down to native 1x resolution:
//   t < 0.28 -> coarsen departing lattice (pitch)
//   0.28..0.64 -> sample arriving lattice at coarse/mid pitch
//   0.64..1.00 -> lock onto native 1x cell pitch
export function modelQuantPhase(
  t: number,
  quantPitch: number,
): { source: 'from' | 'to'; pitch: number; accentBand: boolean; logitTick: boolean } {
  if (t <= 0) {
    return { source: 'from', pitch: 1, accentBand: false, logitTick: false };
  }
  if (t >= 1) {
    return { source: 'to', pitch: 1, accentBand: false, logitTick: false };
  }
  if (t < 0.28) {
    const pitch = t < 0.14 ? Math.max(2, Math.round(quantPitch * 0.75)) : quantPitch;
    return { source: 'from', pitch, accentBand: t >= 0.12, logitTick: false };
  }
  if (t < 0.64) {
    const pitch = t < 0.46 ? quantPitch : Math.max(2, Math.ceil(quantPitch * 0.6));
    return { source: 'to', pitch, accentBand: true, logitTick: true };
  }
  return { source: 'to', pitch: 1, accentBand: t < 0.8, logitTick: false };
}

export type CausalAttentionLink = {
  fromGlyph: number;
  toGlyph: number;
  weight: number;
  strong: boolean;
};

// Computes sparse causal self-attention links from earlier tokens (0..activeGlyph-1)
// into the currently decoding token. Deterministic weights highlight the most
// informative prior token (strong = true, rendered in --homepage-accent).
export function causalAttentionLinks(
  activeGlyph: number,
  salt: number,
): CausalAttentionLink[] {
  if (activeGlyph <= 0) return [];
  const links: CausalAttentionLink[] = [];
  // Keep at most 3 links per active token so the drafting rail stays crisp and legible.
  const start = Math.max(0, activeGlyph - 3);
  let strongIdx = start;
  let maxScore = -1;
  for (let src = start; src < activeGlyph; src++) {
    const score = ((src * 23 + activeGlyph * 13 + salt * 7 + 5) % 100) / 100;
    if (score > maxScore) {
      maxScore = score;
      strongIdx = src;
    }
  }
  for (let src = start; src < activeGlyph; src++) {
    const weight = src === strongIdx ? 0.85 : 0.35;
    links.push({
      fromGlyph: src,
      toGlyph: activeGlyph,
      weight,
      strong: src === strongIdx,
    });
  }
  return links;
}
