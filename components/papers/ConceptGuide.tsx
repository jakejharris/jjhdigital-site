'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  CONCEPT_GUIDE_TOPICS,
  type ConceptGuideTopic,
} from '@/lib/papers/context-folding-data';
import { PRODUCTION_CASE_STUDY } from '@/lib/papers/context-folding-v09';
import DecodeText from './DecodeText';

type ConceptGuideProps = {
  topics?: readonly ConceptGuideTopic[];
  headingClassName?: string;
};

export default function ConceptGuide({
  topics = CONCEPT_GUIDE_TOPICS,
  headingClassName,
}: ConceptGuideProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [switchTick, setSwitchTick] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const selectTab = useCallback((nextIndex: number, focusTab = false) => {
    setActiveIndex(nextIndex);
    setSwitchTick((t) => t + 1);
    const tab = tabRefs.current[nextIndex];
    if (tab) {
      if (focusTab) tab.focus();
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      tab.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        inline: 'nearest',
        block: 'nearest',
      });
    }
  }, []);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
      let nextIndex: number | null = null;
      if (event.key === 'ArrowRight') {
        nextIndex = (index + 1) % topics.length;
      } else if (event.key === 'ArrowLeft') {
        nextIndex = (index - 1 + topics.length) % topics.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = topics.length - 1;
      }
      if (nextIndex !== null) {
        event.preventDefault();
        selectTab(nextIndex, true);
      }
    },
    [selectTab, topics.length],
  );

  return (
    <section
      className="concept-guide"
      aria-labelledby="concept-guide-heading"
      data-testid="concept-guide"
    >
      <div className="paper-section-head">
        <h2
          id="concept-guide-heading"
          className={
            headingClassName ? `paper-section-title ${headingClassName}` : 'paper-section-title'
          }
        >
          Guide
        </h2>
        <p className="paper-section-note">
          Short plain-English notes on the per-session byte ledger, count-only reallocation,
          transactional replay, and locked N=64 plus pure-CF{' '}
          <a
            href={PRODUCTION_CASE_STUDY.modelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="paper-protocol-link"
          >
            <span>{PRODUCTION_CASE_STUDY.model}</span>
            <span className="voxel-arrow" aria-hidden="true">{'↗\uFE0E'}</span>
          </a>{' '}
          benchmarks.
        </p>
      </div>

      <div className="concept-guide-tablist" role="tablist" aria-label="Concept guide">
        {topics.map((topic, index) => {
          const isActive = index === activeIndex;
          return (
            <button
              key={topic.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`guide-tab-${topic.id}`}
              aria-selected={isActive}
              aria-controls={`guide-panel-${topic.id}`}
              tabIndex={isActive ? 0 : -1}
              className={isActive ? 'concept-guide-tab is-active' : 'concept-guide-tab'}
              onClick={() => selectTab(index)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              <DecodeText
                text={topic.title}
                mode="control"
                trigger={isActive ? switchTick : 0}
              />
            </button>
          );
        })}
      </div>

      <div className="concept-guide-panels">
        {topics.map((topic, index) => {
          const isActive = index === activeIndex;
          return (
            <div
              key={topic.id}
              role="tabpanel"
              id={`guide-panel-${topic.id}`}
              aria-label={topic.title}
              data-active={isActive ? 'true' : undefined}
              hidden={hydrated && !isActive}
              tabIndex={0}
              className="concept-guide-panel"
            >
              <h3 className="concept-guide-panel-title">{topic.title}</h3>
              <p className="concept-guide-summary">{topic.summary}</p>
              <ul className="concept-guide-facts">
                {topic.facts.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>
              {topic.id === 'confirmatory-production' && (
                <p className="concept-guide-ref">
                  <a
                    href={PRODUCTION_CASE_STUDY.modelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="paper-protocol-link"
                  >
                    <span>{PRODUCTION_CASE_STUDY.model} weights on Hugging Face</span>
                    <span className="voxel-arrow" aria-hidden="true">{'↗\uFE0E'}</span>
                  </a>
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Without JavaScript, reveal all four concept notes sequentially so every explanation stays readable and crawlable. */}
      <noscript>
        <style>{`.concept-guide-tablist { display: none; } .concept-guide-panel:not([data-active='true']) { display: block; } .concept-guide-panel-title { position: static; width: auto; height: auto; margin: 0 0 8px; overflow: visible; clip: auto; white-space: normal; } .concept-guide-panel + .concept-guide-panel { margin-top: 24px; padding-top: 24px; border-top: 1px solid color-mix(in srgb, var(--homepage-ink) 16%, transparent); }`}</style>
      </noscript>
    </section>
  );
}
