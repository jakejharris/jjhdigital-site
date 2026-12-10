'use client';

import {
  useCallback, useEffect, useRef, useState,
  type FocusEvent, type PointerEvent,
} from 'react';
import { Check, Copy } from 'lucide-react';
import { decodeAt, decodeLength, type DecodedCell, type DecodeMode } from '@/lib/button-decode';

export type EmailCopyVariant = 'inline-reveal' | 'click-reveal' | 'full' | 'monogram';

export type EmailCopyProps = {
  email: string;
  variant?: EmailCopyVariant;
  shortLabel?: string;
  includeNoscript?: boolean;
};

const allowsMotion = () =>
  typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function EmailCopy({
  email,
  variant = 'click-reveal',
  shortLabel,
  includeNoscript = true,
}: EmailCopyProps) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [collapsing, setCollapsing] = useState(false);
  const [cells, setCells] = useState<DecodedCell[] | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const collapseTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const prevExpandedRef = useRef(false);
  const rafRef = useRef(0);
  const passCountRef = useRef(0);
  const copyReqRef = useRef(0);
  const mountedRef = useRef(true);

  const restLabel = shortLabel ?? (variant === 'monogram' ? 'Mail' : 'Email');
  const isFullAlways = variant === 'full';
  const expandOnHover = variant === 'inline-reveal';
  const expanded =
    isFullAlways ||
    state === 'copied' ||
    state === 'failed' ||
    (expandOnHover && (hovered || focused));

  const stopDecode = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    setCells(null);
  }, []);

  const runDecode = useCallback((targetText: string, mode: DecodeMode) => {
    if (!allowsMotion()) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const total = decodeLength(targetText, mode);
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
      setCells(decodeAt(targetText, elapsed, mode, salt));
      rafRef.current = requestAnimationFrame(step);
    };

    setCells(decodeAt(targetText, 0, mode, salt));
    rafRef.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => {
    const wasExpanded = prevExpandedRef.current;
    prevExpandedRef.current = expanded;

    if (expanded) {
      clearTimeout(collapseTimeout.current);
      setCollapsing(false);
      return;
    }

    if (wasExpanded && allowsMotion()) {
      clearTimeout(collapseTimeout.current);
      setCollapsing(true);
      collapseTimeout.current = setTimeout(() => setCollapsing(false), 360);
    }
  }, [expanded]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(timeout.current);
      clearTimeout(collapseTimeout.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  async function copyEmail() {
    const reqId = ++copyReqRef.current;
    clearTimeout(timeout.current);
    clearTimeout(collapseTimeout.current);
    setCollapsing(false);
    try {
      await navigator.clipboard.writeText(email);
      if (!mountedRef.current || reqId !== copyReqRef.current) return;
      clearTimeout(timeout.current);
      setState('copied');
      runDecode(email, 'reveal');
      timeout.current = setTimeout(() => {
        if (!mountedRef.current || reqId !== copyReqRef.current) return;
        setState('idle');
      }, 2400);
    } catch {
      if (!mountedRef.current || reqId !== copyReqRef.current) return;
      clearTimeout(timeout.current);
      setState('failed');
      stopDecode();
    }
  }

  function handlePointerEnter(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === 'touch') return;
    setHovered(true);
    if (expandOnHover && !expanded) {
      runDecode(email, 'reveal');
    } else if (variant === 'monogram') {
      runDecode(restLabel, 'hover');
    }
  }

  function handlePointerLeave() {
    setHovered(false);
    if (state === 'idle') stopDecode();
  }

  function handleFocus(event: FocusEvent<HTMLButtonElement>) {
    if (event.currentTarget.matches(':focus-visible')) {
      setFocused(true);
      if (expandOnHover && !expanded) runDecode(email, 'reveal');
    }
  }

  function handleBlur() {
    setFocused(false);
  }

  const showDecodeOnShort = !expanded && variant === 'monogram' && cells !== null;
  const showDecodeOnFull = expanded && cells !== null;
  const hasVisibleDecode = showDecodeOnShort || showDecodeOnFull;

  return (
    <div className="email-copy-wrap" data-variant={variant}>
      <div className="email-copy-control">
        <button
          type="button"
          className="homepage-email-button"
          data-variant={variant}
          data-expanded={expanded ? 'true' : undefined}
          data-collapsing={collapsing ? 'true' : undefined}
          data-copied={state === 'copied'}
          data-decoding={hasVisibleDecode ? 'true' : undefined}
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onClick={copyEmail}
          aria-label={`Copy ${email} to clipboard`}
        >
          {isFullAlways ? (
            <span className="email-full-static">
              <span className="studio-btn-label" data-decoding={showDecodeOnFull ? 'true' : undefined}>
                <span className="studio-btn-text">{email}</span>
                {showDecodeOnFull && (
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
              <span className="email-icon" aria-hidden="true">
                <Copy className="copy-glyph" size={15} strokeWidth={1.5} />
                <Check className="copy-check" size={15} strokeWidth={1.75} />
              </span>
            </span>
          ) : (
            <span className="email-reveal-track" data-expanded={expanded ? 'true' : undefined}>
              <span className="email-label-short" aria-hidden={expanded}>
                <span className="email-label-short-inner">
                  <span className="studio-btn-label" data-decoding={showDecodeOnShort ? 'true' : undefined}>
                    <span className="studio-btn-text">{restLabel}</span>
                    {showDecodeOnShort && (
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
                </span>
              </span>
              <span className="email-label-full" aria-hidden={!expanded}>
                <span className="email-label-full-inner">
                  <span className="studio-btn-label" data-decoding={showDecodeOnFull ? 'true' : undefined}>
                    <span className="studio-btn-text">{email}</span>
                    {showDecodeOnFull && (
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
                  <span className="email-icon" aria-hidden="true">
                    <Copy className="copy-glyph" size={15} strokeWidth={1.5} />
                    <Check className="copy-check" size={15} strokeWidth={1.75} />
                  </span>
                </span>
              </span>
            </span>
          )}
          <span className="studio-btn-rule" aria-hidden="true">
            <span className="studio-btn-rule-ink" />
            <span className="studio-btn-rule-head" />
          </span>
        </button>
        <div className="email-feedback" role="status" aria-label="Contact" aria-live="polite">
          {state === 'copied'
            ? 'Copied to clipboard'
            : state === 'failed'
              ? <a href={`mailto:${email}`}>Open your email app instead</a>
              : ''}
        </div>
      </div>
      {includeNoscript && (
        <noscript>
          <style>{'.email-copy-control { display: none; } .mood-controls { visibility: hidden; }'}</style>
          <a href={`mailto:${email}`} className="homepage-email-button" aria-label="Send an email">{email}</a>
        </noscript>
      )}
    </div>
  );
}
