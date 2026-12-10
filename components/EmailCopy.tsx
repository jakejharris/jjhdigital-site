'use client';

import {
  useCallback, useEffect, useRef, useState,
  type FocusEvent, type PointerEvent,
} from 'react';
import { Check, Copy } from 'lucide-react';
import { useIsomorphicLayoutEffect } from '@/components/wordmark-shared';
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
  const [cells, setCells] = useState<DecodedCell[] | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const prevExpandedRef = useRef(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const trackRef = useRef<HTMLSpanElement>(null);
  const shortRef = useRef<HTMLSpanElement>(null);
  const fullRef = useRef<HTMLSpanElement>(null);
  const ruleInkRef = useRef<HTMLSpanElement>(null);
  const ruleHeadRef = useRef<HTMLSpanElement>(null);
  const trackAnimRef = useRef<Animation | null>(null);
  const ruleAnimsRef = useRef<Animation[]>([]);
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

  const cancelRuleAnims = useCallback(() => {
    for (const anim of ruleAnimsRef.current) anim.cancel();
    ruleAnimsRef.current = [];
  }, []);

  const cancelMotionAnims = useCallback(() => {
    trackAnimRef.current?.cancel();
    trackAnimRef.current = null;
    if (buttonRef.current) delete buttonRef.current.dataset.shrinking;
    cancelRuleAnims();
  }, [cancelRuleAnims]);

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

  // Animate concrete pixel width via WAAPI synchronously before paint so
  // button width and both underline layers glide in exact lockstep with zero
  // Frame-0 race and zero Chromium inline-grid 1fr/0fr snap-back.
  useIsomorphicLayoutEffect(() => {
    const wasExpanded = prevExpandedRef.current;
    prevExpandedRef.current = expanded;

    if (isFullAlways || wasExpanded === expanded) return;

    const track = trackRef.current;
    const shortEl = shortRef.current;
    const fullEl = fullRef.current;
    if (!track || !shortEl || !fullEl) return;

    const btn = buttonRef.current;
    const btnScale = btn && btn.offsetWidth > 0
      ? btn.getBoundingClientRect().width / btn.offsetWidth
      : 1;
    const safeScale = Number.isFinite(btnScale) && btnScale > 0.5 ? btnScale : 1;
    const layoutWidth = (el: HTMLElement) => el.getBoundingClientRect().width / safeScale;

    const liveWidth = trackAnimRef.current?.playState === 'running'
      ? layoutWidth(track)
      : null;

    cancelMotionAnims();

    if (!allowsMotion() || typeof track.animate !== 'function') return;

    const shortWidth = Math.max(44, layoutWidth(shortEl));
    const fullWidth = Math.max(44, layoutWidth(fullEl));
    const fromWidth = Math.max(44, liveWidth ?? (wasExpanded ? fullWidth : shortWidth));
    const toWidth = expanded ? fullWidth : shortWidth;

    if (Math.abs(fromWidth - toWidth) > 0.5) {
      if (wasExpanded && !expanded && btn) {
        btn.dataset.shrinking = 'true';
      }
      const anim = track.animate(
        [{ width: `${fromWidth}px` }, { width: `${toWidth}px` }],
        { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'none' },
      );
      trackAnimRef.current = anim;
      const clearTrack = () => {
        if (trackAnimRef.current === anim) {
          trackAnimRef.current = null;
          if (buttonRef.current) delete buttonRef.current.dataset.shrinking;
        }
      };
      anim.addEventListener('finish', clearTrack, { once: true });
      anim.addEventListener('cancel', clearTrack, { once: true });
    }

    // On collapse back to resting idle (not hovered/focused), keep the accent
    // rule locked 100% flush with the shrinking right edge while gently fading
    // out into the base hairline.
    if (wasExpanded && !expanded && !hovered && !focused) {
      const activeRuleAnims: Animation[] = [];
      const ink = ruleInkRef.current;
      const head = ruleHeadRef.current;
      if (ink && typeof ink.animate === 'function') {
        activeRuleAnims.push(
          ink.animate(
            [
              { transform: 'scaleX(1)', opacity: 1 },
              { transform: 'scaleX(1)', opacity: 0 },
            ],
            { duration: 340, easing: 'ease-out', fill: 'none' },
          ),
        );
      }
      if (head && typeof head.animate === 'function') {
        activeRuleAnims.push(
          head.animate(
            [
              { transform: 'scale(1)', opacity: 1 },
              { transform: 'scale(0.6)', opacity: 0 },
            ],
            { duration: 220, easing: 'ease-out', fill: 'none' },
          ),
        );
      }
      ruleAnimsRef.current = activeRuleAnims;
      const lead = activeRuleAnims[0];
      if (lead) {
        const clearRules = () => {
          if (ruleAnimsRef.current === activeRuleAnims) ruleAnimsRef.current = [];
        };
        lead.addEventListener('finish', clearRules, { once: true });
        lead.addEventListener('cancel', clearRules, { once: true });
      }
    }
  }, [expanded, isFullAlways, hovered, focused, cancelMotionAnims]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = (event: MediaQueryListEvent) => {
      if (!event.matches) return;
      cancelMotionAnims();
      stopDecode();
    };
    mq.addEventListener('change', onMotionChange);
    return () => {
      mq.removeEventListener('change', onMotionChange);
    };
  }, [cancelMotionAnims, stopDecode]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(timeout.current);
      cancelMotionAnims();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [cancelMotionAnims]);

  async function copyEmail() {
    const reqId = ++copyReqRef.current;
    clearTimeout(timeout.current);
    cancelRuleAnims();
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
    cancelRuleAnims();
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
      cancelRuleAnims();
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
          ref={buttonRef}
          type="button"
          className="homepage-email-button"
          data-variant={variant}
          data-expanded={expanded ? 'true' : undefined}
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
            <span ref={trackRef} className="email-reveal-track" data-expanded={expanded ? 'true' : undefined}>
              <span ref={shortRef} className="email-label-short" aria-hidden={expanded}>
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
              <span ref={fullRef} className="email-label-full" aria-hidden={!expanded}>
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
            <span ref={ruleInkRef} className="studio-btn-rule-ink" />
            <span ref={ruleHeadRef} className="studio-btn-rule-head" />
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
