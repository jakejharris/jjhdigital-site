// Bespoke autoregressive quantized-lattice canvas renderer for /models.
// Visualizes what AI models actually do — causal self-attention brackets,
// coarse-to-fine weight quantization grids, active row activations, and
// discrete logit ticks — in pure JJH DIGITAL paper, ink, accent, and hairline craft.
// Zero idle rAF frames once a decode pass completes.

import type { GlyphLayout } from '@/components/pixel-morph';
import type { Cell } from '@/lib/pixel-type';
import {
  causalAttentionLinks,
  deterministicLogitGlyph,
  MODEL_DECODE_TIMING,
  modelDecodeTotalMs,
  modelQuantPhase,
} from '@/lib/masthead-type';

export type ModelDecodeStyle = {
  ink: string;
  accent: string;
  fontFamily: string;
  quantPitch: 2 | 3 | 4;
  salt: number;
};

type GlyphBox = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  cx: number;
  cell: number;
};

function measureBox(cells: Cell[] | undefined): GlyphBox {
  if (!cells || cells.length === 0) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0, cx: 0, cell: 3 };
  }
  let minX = cells[0].x;
  let maxX = minX;
  let minY = cells[0].y;
  let maxY = minY;
  const cell = Math.max(2, Math.round(cells[0].size || 3));
  for (let i = 1; i < cells.length; i++) {
    const c = cells[i];
    if (c.x < minX) minX = c.x;
    else if (c.x > maxX) maxX = c.x;
    if (c.y < minY) minY = c.y;
    else if (c.y > maxY) maxY = c.y;
  }
  const half = cell * 0.5;
  return {
    minX: minX - half,
    maxX: maxX + half,
    minY: minY - half,
    maxY: maxY + half,
    cx: (minX + maxX) * 0.5,
    cell,
  };
}

export type ModelDecodeEngine = ReturnType<typeof createModelDecodeEngine>;

export function createModelDecodeEngine(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  let frame = 0;
  let cssWidth = 0;
  let cssHeight = 0;
  let started = 0;
  let lastNow = 0;
  let totalMs = 0;
  let fromLayout: GlyphLayout = [];
  let toLayout: GlyphLayout = [];
  let fromBoxes: GlyphBox[] = [];
  let toBoxes: GlyphBox[] = [];
  let activeStyle: ModelDecodeStyle = {
    ink: '#292722',
    accent: '#963e2c',
    fontFamily: 'sans-serif',
    quantPitch: 2,
    salt: 1,
  };
  let onDoneCallback: (() => void) | undefined;
  const occupied = new Set<number>();

  function fit() {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(rect.width * ratio));
    const height = Math.max(1, Math.round(rect.height * ratio));
    cssWidth = rect.width;
    cssHeight = rect.height;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function drawCellsQuantized(
    cells: Cell[],
    box: GlyphBox,
    pitch: number,
    localT: number,
    accentBand: boolean,
    salt: number,
    glyphIndex: number,
  ) {
    if (!ctx || cells.length === 0) return;
    const baseCell = box.cell;
    const step = pitch > 1 ? Math.min(Math.max(baseCell * 2, 7), baseCell * pitch) : baseCell;
    const gap = pitch > 1 ? 1 : localT > 0 && localT < 0.92 && baseCell >= 3 ? 1 : 0;
    const side = Math.max(1, step - gap);
    const height = Math.max(1, box.maxY - box.minY);
    const sweepY = box.minY + height * Math.min(1, Math.max(0, (localT - 0.08) / 0.72));
    const bandRadius = Math.max(step * 1.15, height * 0.14);

    occupied.clear();
    const accentRects: number[] = [];
    const inkRects: number[] = [];

    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      const col = Math.floor(c.x / step);
      const row = Math.floor(c.y / step);
      const key = (row + 512) * 4096 + (col + 512);
      if (occupied.has(key)) continue;
      occupied.add(key);

      const left = col * step;
      const top = row * step;
      const centerY = top + step * 0.5;
      const inBand = accentBand && Math.abs(centerY - sweepY) <= bandRadius;
      const isActiveHead =
        inBand && ((col * 7 + row * 13 + glyphIndex * 5 + salt * 3) & 3) === 0;

      if (isActiveHead) {
        accentRects.push(left, top, side);
      } else {
        inkRects.push(left, top, side);
      }
    }

    if (inkRects.length > 0) {
      ctx.fillStyle = activeStyle.ink;
      ctx.beginPath();
      for (let i = 0; i < inkRects.length; i += 3) {
        ctx.rect(inkRects[i], inkRects[i + 1], inkRects[i + 2], inkRects[i + 2]);
      }
      ctx.fill();
    }

    if (accentRects.length > 0) {
      ctx.fillStyle = activeStyle.accent;
      ctx.beginPath();
      for (let i = 0; i < accentRects.length; i += 3) {
        ctx.rect(accentRects[i], accentRects[i + 1], accentRects[i + 2], accentRects[i + 2]);
      }
      ctx.fill();
    }
  }

  function drawFrame(now: number) {
    if (!ctx) return;
    lastNow = now;
    const elapsed = now - started;
    const clearW = cssWidth > 0 ? cssWidth : canvas.width;
    const clearH = cssHeight > 0 ? cssHeight : canvas.height;
    ctx.clearRect(0, 0, clearW, clearH);

    const glyphCount = Math.max(fromLayout.length, toLayout.length);
    const { tokenStaggerMs, tokenDurationMs } = MODEL_DECODE_TIMING;
    const { ink, accent, fontFamily, quantPitch, salt } = activeStyle;

    // Identify the rightmost currently decoding token for causal attention arcs.
    let activeGlyph = -1;
    let activeLocalT = 0;
    let railBaseY = Infinity;

    for (let g = 0; g < glyphCount; g++) {
      const box = toBoxes[g] ?? fromBoxes[g];
      if (box && box.minY > 0 && box.minY < railBaseY) {
        railBaseY = box.minY;
      }
      const localT = (elapsed - g * tokenStaggerMs) / tokenDurationMs;
      if (localT > 0.04 && localT < 0.9) {
        activeGlyph = g;
        activeLocalT = localT;
      }
    }

    // Layer 1: Architectural stepped causal self-attention links above the cap line.
    if (activeGlyph > 0 && Number.isFinite(railBaseY)) {
      const links = causalAttentionLinks(activeGlyph, salt);
      const anchorY = Math.max(12, Math.round(railBaseY) - 6) + 0.5;
      const dstBox = toBoxes[activeGlyph] ?? fromBoxes[activeGlyph];
      const dstX = Math.round(dstBox.cx) + 0.5;
      const linkFade = Math.sin(Math.min(1, Math.max(0, activeLocalT)) * Math.PI);

      ctx.save();
      ctx.lineWidth = 1;
      for (let i = 0; i < links.length; i++) {
        const link = links[i];
        const srcBox = toBoxes[link.fromGlyph] ?? fromBoxes[link.fromGlyph];
        const srcX = Math.round(srcBox.cx) + 0.5;
        const tierY = Math.max(2.5, anchorY - 5 - i * 4);

        ctx.strokeStyle = link.strong ? accent : ink;
        ctx.globalAlpha = link.strong ? 0.62 * linkFade : 0.18 * linkFade;
        ctx.beginPath();
        ctx.moveTo(srcX, anchorY);
        ctx.lineTo(srcX, tierY);
        ctx.lineTo(dstX, tierY);
        ctx.lineTo(dstX, anchorY);
        ctx.stroke();

        // Crisp 3px square architectural anchor pips at source & destination token columns.
        ctx.fillStyle = link.strong ? accent : ink;
        ctx.globalAlpha = link.strong ? 0.85 * linkFade : 0.28 * linkFade;
        ctx.fillRect(Math.round(srcX - 1.5), Math.round(anchorY - 1.5), 3, 3);
      }
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.9 * linkFade;
      ctx.fillRect(Math.round(dstX - 1.5), Math.round(anchorY - 1.5), 3, 3);
      ctx.restore();
    }

    // Layer 2: Per-token quantized voxel lattice, baseline decode rail, and discrete logit ticks.
    for (let g = 0; g < glyphCount; g++) {
      const rawT = (elapsed - g * tokenStaggerMs) / tokenDurationMs;
      const localT = Math.min(1, Math.max(0, rawT));
      const phase = modelQuantPhase(localT, quantPitch);
      const cells = phase.source === 'from' ? fromLayout[g] ?? [] : toLayout[g] ?? [];
      const box = phase.source === 'from' ? fromBoxes[g] : toBoxes[g];

      drawCellsQuantized(cells, box, phase.pitch, localT, phase.accentBand, salt, g);

      // Subtle token baseline cursor while actively decoding this token.
      if (localT > 0.12 && localT < 0.88 && box.maxX > box.minX) {
        const baselineY = Math.round(box.maxY) + 4.5;
        const cursorX = Math.round(box.minX + (box.maxX - box.minX) * Math.min(1, localT * 1.15));
        ctx.save();
        ctx.strokeStyle = ink;
        ctx.globalAlpha = 0.24;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(box.minX) + 0.5, baselineY);
        ctx.lineTo(Math.round(box.maxX) + 0.5, baselineY);
        ctx.stroke();

        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.9;
        ctx.fillRect(cursorX - 1, Math.round(baselineY - 1.5), 3, 3);
        ctx.restore();
      }

      // Fleeting discrete logit glyphs (0/1/+/:/×/·) snapped at active token perimeter.
      if (phase.logitTick && box.maxX > box.minX) {
        const tickStep = Math.floor(elapsed / 42);
        const topGlyph = deterministicLogitGlyph(g, tickStep, salt);
        const botGlyph = deterministicLogitGlyph(g + 3, tickStep + 1, salt);
        ctx.save();
        ctx.font = `600 10px ${fontFamily}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.88;
        ctx.fillText(topGlyph, Math.round(box.maxX + 3), Math.round(box.minY + 3));
        ctx.fillStyle = ink;
        ctx.globalAlpha = 0.48;
        ctx.fillText(botGlyph, Math.round(box.minX - 2), Math.round(box.maxY - 2));
        ctx.restore();
      }
    }

    if (elapsed < totalMs) {
      frame = requestAnimationFrame(drawFrame);
    } else {
      frame = 0;
      ctx.clearRect(0, 0, clearW, clearH);
      const done = onDoneCallback;
      onDoneCallback = undefined;
      done?.();
    }
  }

  return {
    get running() {
      return frame !== 0;
    },
    fit,
    capture(): GlyphLayout {
      const glyphCount = Math.max(fromLayout.length, toLayout.length);
      if (glyphCount === 0) return [];
      const elapsed = Math.max(0, lastNow - started);
      const { tokenStaggerMs, tokenDurationMs } = MODEL_DECODE_TIMING;
      const snapshot: GlyphLayout = [];
      for (let g = 0; g < glyphCount; g++) {
        const rawT = (elapsed - g * tokenStaggerMs) / tokenDurationMs;
        const localT = Math.min(1, Math.max(0, rawT));
        const phase = modelQuantPhase(localT, activeStyle.quantPitch);
        const cells = phase.source === 'from' ? fromLayout[g] ?? [] : toLayout[g] ?? [];
        snapshot.push(cells.map((c) => ({ ...c })));
      }
      return snapshot;
    },
    decode(
      from: GlyphLayout,
      to: GlyphLayout,
      style: ModelDecodeStyle,
      onDone: () => void,
    ) {
      cancelAnimationFrame(frame);
      if (!ctx) {
        onDone();
        return;
      }
      fromLayout = from;
      toLayout = to;
      fromBoxes = from.map(measureBox);
      toBoxes = to.map(measureBox);
      activeStyle = style;
      onDoneCallback = onDone;
      totalMs = modelDecodeTotalMs(Math.max(from.length, to.length));
      if (totalMs <= 0) {
        onDone();
        return;
      }
      started = performance.now();
      drawFrame(started);
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      onDoneCallback = undefined;
      fromLayout = [];
      toLayout = [];
      fromBoxes = [];
      toBoxes = [];
      ctx?.clearRect(0, 0, cssWidth > 0 ? cssWidth : canvas.width, cssHeight > 0 ? cssHeight : canvas.height);
    },
  };
}
