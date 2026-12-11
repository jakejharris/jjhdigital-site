'use client';

import { useEffect, useRef, useState } from 'react';
import { decodeLength, decodeStringAt, type DecodeMode } from '@/lib/decode';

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

// Deterministic character/numeral decode slot locked to the target glyph width.
// Reserves exact layout width with an invisible target copy so zero layout shift
// can occur during a decode sweep. Instant under prefers-reduced-motion: reduce.
export default function DecodeText({
  text,
  mode = 'control',
  trigger = 0,
  className,
}: DecodeTextProps) {
  const [rendered, setRendered] = useState(text);
  const [decoding, setDecoding] = useState(false);
  const mountedRef = useRef(false);
  const saltRef = useRef(0);

  useEffect(() => {
    // Skip decode on initial hydration paint so first render is quiet and steady.
    if (!mountedRef.current) {
      mountedRef.current = true;
      setRendered(text);
      setDecoding(false);
      return;
    }

    if (prefersReducedMotion() || !text) {
      setRendered(text);
      setDecoding(false);
      return;
    }

    saltRef.current += 1;
    const salt = saltRef.current;
    const totalMs = decodeLength(text, mode);
    if (totalMs <= 0) {
      setRendered(text);
      setDecoding(false);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    setDecoding(true);

    const step = (now: number) => {
      const elapsed = now - start;
      if (elapsed >= totalMs) {
        setRendered(text);
        setDecoding(false);
        return;
      }
      setRendered(decodeStringAt(text, elapsed, mode, salt));
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [text, mode, trigger]);

  return (
    <span className={className ? `decode-slot ${className}` : 'decode-slot'} data-decoding={decoding || undefined}>
      <span className="decode-measure" aria-hidden="true">
        {text}
      </span>
      <span className="decode-live" aria-hidden="true">
        {rendered}
      </span>
      <span className="sr-only">{text}</span>
    </span>
  );
}
