'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import DecodeText from './DecodeText';
import styles from './PaperDisclosure.module.css';

export const PAPER_DISCLOSURE_OPEN_EVENT = 'paper-disclosure:open';

export type PaperDisclosureProps = {
  id?: string;
  eyebrow: string;
  title: string;
  meta: string;
  openLabel: string;
  closeLabel: string;
  testId?: string;
  children: ReactNode;
};

function PixelChevron({ open }: { open: boolean }) {
  return (
    <svg
      className={open ? `${styles.chevron} ${styles.chevronOpen}` : styles.chevron}
      width="10"
      height="10"
      viewBox="0 0 10 10"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      {/* 5x5 pixel chevron snapped to the 2px architectural pixel grid */}
      <rect x="0" y="2" width="2" height="2" fill="currentColor" />
      <rect x="2" y="4" width="2" height="2" fill="currentColor" />
      <rect x="4" y="6" width="2" height="2" fill="currentColor" />
      <rect x="6" y="4" width="2" height="2" fill="currentColor" />
      <rect x="8" y="2" width="2" height="2" fill="currentColor" />
    </svg>
  );
}

export default function PaperDisclosure({
  id = 'paper-disclosure',
  eyebrow,
  title,
  meta,
  openLabel,
  closeLabel,
  testId = 'paper-disclosure',
  children,
}: PaperDisclosureProps) {
  const [open, setOpen] = useState(false);
  const [toggleTick, setToggleTick] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const rootRef = useRef<HTMLElement | null>(null);
  const reactId = useId();
  const panelId = `${id}-panel-${reactId.replace(/:/g, '')}`;

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const handleOpenRequest = () => {
      setOpen((prev) => {
        if (!prev) {
          setToggleTick((t) => t + 1);
          return true;
        }
        return prev;
      });
    };
    el.addEventListener(PAPER_DISCLOSURE_OPEN_EVENT, handleOpenRequest);
    return () => {
      el.removeEventListener(PAPER_DISCLOSURE_OPEN_EVENT, handleOpenRequest);
    };
  }, []);

  const handleToggle = useCallback(() => {
    setOpen((prev) => !prev);
    setToggleTick((t) => t + 1);
  }, []);

  return (
    <section
      ref={rootRef}
      className={styles.section}
      data-paper-disclosure={id}
      data-open={open ? 'true' : 'false'}
      data-testid={testId}
      aria-label={title}
    >
      <h2 className={styles.heading}>
        <button
          type="button"
          className={styles.trigger}
          aria-expanded={open}
          aria-controls={panelId}
          data-testid={`${testId}-toggle`}
          onClick={handleToggle}
        >
          <span className={styles.triggerCopy}>
            <span className={styles.eyebrow}>{eyebrow}</span>
            <span className={styles.title}>
              <DecodeText text={title} mode="control" trigger={toggleTick} />
            </span>
            <span className={styles.meta}>{meta}</span>
          </span>

          <span className={styles.action} data-paper-disclosure-action="">
            <DecodeText
              text={open ? closeLabel : openLabel}
              mode="control"
              trigger={toggleTick}
            />
            <PixelChevron open={open} />
          </span>
        </button>
      </h2>

      <div
        id={panelId}
        className={styles.body}
        data-paper-disclosure-body=""
        data-open={open ? 'true' : 'false'}
        aria-hidden={hydrated && !open ? true : undefined}
        inert={hydrated && !open ? true : undefined}
      >
        <div className={styles.bodyInner}>
          <div className={styles.content}>{children}</div>
        </div>
      </div>

      {/* Without JavaScript, reveal all archived tables so crawlers and no-JS readers see every row. */}
      <noscript>
        <style>{`[data-paper-disclosure="${id}"] [data-paper-disclosure-body] { grid-template-rows: 1fr !important; opacity: 1 !important; visibility: visible !important; } [data-paper-disclosure="${id}"] [data-paper-disclosure-action] { display: none !important; }`}</style>
      </noscript>
    </section>
  );
}
