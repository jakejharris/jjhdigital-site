'use client';

import { Fragment, useRef, useState, type ReactNode } from 'react';
import { useIsomorphicLayoutEffect } from '@/components/wordmark-shared';
import { decodeAt, decodeLength, type DecodedCell, type DecodeMode } from '@/lib/decode';

type DecodeTextProps = {
  text: string;
  mode?: DecodeMode;
  trigger?: number | string;
  className?: string;
};

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Render decoded cells grouped by word so multi-line titles keep identical
// word wrap boundaries while each active print-head glyph stays locked to
// the exact advance width and baseline of its target letter.
function renderDecodedCells(cells: DecodedCell[]): ReactNode[] {
  const nodes: ReactNode[] = [];
  let i = 0;

  while (i < cells.length) {
    if (!cells[i].target.trim()) {
      let ws = '';
      const start = i;
      while (i < cells.length && !cells[i].target.trim()) {
        ws += cells[i].char;
        i += 1;
      }
      nodes.push(<Fragment key={`w-${start}`}>{ws}</Fragment>);
      continue;
    }

    const wordStart = i;
    const wordParts: ReactNode[] = [];
    while (i < cells.length && cells[i].target.trim()) {
      if (cells[i].state === 'head') {
        const cell = cells[i];
        wordParts.push(
          <span key={i} className="decode-cell" data-state="head">
            <span className="decode-cell-measure">{cell.target}</span>
            <span className="decode-cell-glyph">{cell.char}</span>
          </span>,
        );
        i += 1;
      } else {
        let plain = '';
        const runStart = i;
        while (i < cells.length && cells[i].target.trim() && cells[i].state !== 'head') {
          plain += cells[i].target;
          i += 1;
        }
        wordParts.push(<Fragment key={runStart}>{plain}</Fragment>);
      }
    }

    nodes.push(
      <span key={`word-${wordStart}`} className="decode-word">
        {wordParts}
      </span>,
    );
  }

  return nodes;
}

// Deterministic character/numeral decode slot locked to the target glyph width.
// Reserves exact layout width with an invisible target copy so zero layout shift
// or clipping can occur during a decode sweep. Instant under prefers-reduced-motion: reduce.
export default function DecodeText({
  text,
  mode = 'control',
  trigger = 0,
  className,
}: DecodeTextProps) {
  const [cells, setCells] = useState<DecodedCell[] | null>(null);
  const prevKeyRef = useRef(`${text}\0${mode}\0${trigger}`);
  const saltRef = useRef(0);

  useIsomorphicLayoutEffect(() => {
    const key = `${text}\0${mode}\0${trigger}`;
    // Skip decode on initial hydration paint (and StrictMode remount) so first render is quiet.
    if (key === prevKeyRef.current) {
      return;
    }
    prevKeyRef.current = key;

    if (prefersReducedMotion() || !text) {
      setCells(null);
      return;
    }

    const totalMs = decodeLength(text, mode);
    if (totalMs <= 0) {
      setCells(null);
      return;
    }

    saltRef.current += 1;
    const salt = saltRef.current;
    let rafId = 0;
    const start = performance.now();

    // Render frame 0 synchronously before paint so there is no un-decoded flash frame.
    setCells(decodeAt(text, 0, mode, salt));

    const step = (now: number) => {
      if (prefersReducedMotion()) {
        setCells(null);
        return;
      }
      const elapsed = now - start;
      if (elapsed >= totalMs) {
        setCells(null);
        return;
      }
      setCells(decodeAt(text, elapsed, mode, salt));
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [text, mode, trigger]);

  const decoding = cells !== null;

  return (
    <span
      className={className ? `decode-slot ${className}` : 'decode-slot'}
      data-decoding={decoding ? 'true' : undefined}
    >
      <span className="decode-measure" aria-hidden="true">
        {text}
      </span>
      <span className="decode-live" aria-hidden="true">
        {cells ? renderDecodedCells(cells) : text}
      </span>
      <span className="sr-only">{text}</span>
    </span>
  );
}
