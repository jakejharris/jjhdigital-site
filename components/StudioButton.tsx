'use client';

import Link from 'next/link';
import {
  useCallback, useEffect, useRef, useState,
  type FocusEvent, type PointerEvent,
} from 'react';
import { decodeAt, decodeLength, type DecodedCell, type DecodeMode } from '@/lib/button-decode';

export type StudioButtonVariant = 'decode' | 'stamp' | 'curtain';

export type StudioButtonProps = {
  label: string;
  href?: string;
  variant?: StudioButtonVariant;
  index?: string;
  direction?: 'forward' | 'back';
  previewOnly?: boolean;
  className?: string;
  onEvent?: (event: string) => void;
};

const allowsMotion = () =>
  typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function PixelArrow({ direction = 'forward' }: { direction?: 'forward' | 'back' }) {
  return (
    <svg
      className={`studio-btn-arrow${direction === 'back' ? ' studio-btn-arrow-back' : ''}`}
      width="10"
      height="10"
      viewBox="0 0 10 10"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      {/* Tail pixels ignite sequentially on hover and press into a solid 5x5 pixel arrow */}
      <rect className="px-tail px-tail-1" x="0" y="4" width="2" height="2" fill="currentColor" />
      <rect className="px-tail px-tail-2" x="2" y="4" width="2" height="2" fill="currentColor" />
      <rect className="px-tail px-tail-3" x="4" y="4" width="4" height="2" fill="currentColor" />
      {/* 5-pixel chevron head snapped to the 2px pixel grid */}
      <g className="px-head">
        <rect x="4" y="0" width="2" height="2" fill="currentColor" />
        <rect x="6" y="2" width="2" height="2" fill="currentColor" />
        <rect x="8" y="4" width="2" height="2" fill="currentColor" />
        <rect x="6" y="6" width="2" height="2" fill="currentColor" />
        <rect x="4" y="8" width="2" height="2" fill="currentColor" />
      </g>
    </svg>
  );
}

export default function StudioButton({
  label,
  href,
  variant = 'decode',
  index,
  direction = 'forward',
  previewOnly = false,
  className,
  onEvent,
}: StudioButtonProps) {
  const [cells, setCells] = useState<DecodedCell[] | null>(null);
  const [pressed, setPressed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const rafRef = useRef(0);
  const confirmTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const passCountRef = useRef(0);

  const stopDecode = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    setCells(null);
  }, []);

  const runDecode = useCallback((mode: DecodeMode) => {
    if (!allowsMotion()) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const total = decodeLength(label, mode);
    if (total <= 0) return;

    const salt = ++passCountRef.current;
    const started = performance.now();

    const step = (now: number) => {
      if (!allowsMotion()) {
        rafRef.current = 0;
        setCells(null);
        return;
      }
      const elapsed = now - started;
      if (elapsed >= total) {
        rafRef.current = 0;
        setCells(null);
        return;
      }
      setCells(decodeAt(label, elapsed, mode, salt));
      rafRef.current = requestAnimationFrame(step);
    };

    setCells(decodeAt(label, 0, mode, salt));
    rafRef.current = requestAnimationFrame(step);
  }, [label]);

  useEffect(() => () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    clearTimeout(confirmTimerRef.current);
  }, []);

  const handlePointerEnter = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch') return;
    runDecode('hover');
    onEvent?.('hover');
  };

  const handlePointerLeave = () => {
    setPressed(false);
    stopDecode();
  };

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    setPressed(true);
    if (event.pointerType === 'touch') runDecode('press');
    onEvent?.('press');
  };

  const handlePointerUp = () => {
    setPressed(false);
  };

  const handleFocus = (event: FocusEvent<HTMLElement>) => {
    if (event.currentTarget.matches(':focus-visible')) {
      runDecode('hover');
      onEvent?.('focus');
    }
  };

  const handleClick = () => {
    setPressed(false);
    if (allowsMotion()) {
      setConfirming(true);
      runDecode('confirm');
      clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = setTimeout(() => setConfirming(false), 240);
    }
    onEvent?.('click');
  };

  const classes = [
    'studio-btn',
    `studio-btn-${variant}`,
    className,
  ].filter(Boolean).join(' ');

  const sharedProps = {
    className: classes,
    'data-variant': variant,
    'data-decoding': cells ? 'true' : undefined,
    'data-pressed': pressed ? 'true' : undefined,
    'data-confirm': confirming ? 'true' : undefined,
    onPointerEnter: handlePointerEnter,
    onPointerLeave: handlePointerLeave,
    onPointerDown: handlePointerDown,
    onPointerUp: handlePointerUp,
    onPointerCancel: handlePointerLeave,
    onFocus: handleFocus,
    onClick: handleClick,
  };

  const inner = (
    <span className="studio-btn-inner">
      {direction === 'back' && <PixelArrow direction="back" />}
      {variant === 'stamp' && index && (
        <span className="studio-btn-index" aria-hidden="true">{index}</span>
      )}
      <span className="studio-btn-label">
        <span className="studio-btn-text">{label}</span>
        {cells && (
          <span className="studio-btn-overlay" aria-hidden="true">
            {cells.map((cell, i) => (
              <span key={i} className="studio-btn-slot" data-state={cell.state}>
                <span className="studio-btn-measure">{cell.target}</span>
                <span className="studio-btn-glyph">{cell.char}</span>
              </span>
            ))}
          </span>
        )}
      </span>
      {direction === 'forward' && <PixelArrow direction="forward" />}
    </span>
  );

  const content = (
    <>
      {variant === 'stamp' && <span className="studio-btn-corners" aria-hidden="true" />}
      {inner}
      {variant === 'curtain' && (
        <span className="studio-btn-fill" aria-hidden="true">
          {inner}
        </span>
      )}
      {variant === 'decode' && (
        <span className="studio-btn-rule" aria-hidden="true">
          <span className="studio-btn-rule-ink" />
          <span className="studio-btn-rule-head" />
        </span>
      )}
    </>
  );

  if (previewOnly || !href) {
    return (
      <button type="button" {...sharedProps}>
        {content}
      </button>
    );
  }

  return (
    <Link href={href} {...sharedProps}>
      {content}
    </Link>
  );
}
