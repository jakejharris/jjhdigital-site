'use client';

import type { ReactNode } from 'react';
import {
  useConceptTimeline,
  type ConceptStepIndex,
  type ConceptTimelineSpec,
} from './useConceptTimeline';

export type ConceptRenderContext = {
  t: number;
  mode: 'wide' | 'narrow';
  activeStep: ConceptStepIndex;
};

export type ConceptFigureProps = {
  spec: ConceptTimelineSpec;
  figcaptionNode?: ReactNode;
  stepLabels?: readonly [ReactNode, ReactNode, ReactNode];
  children: (ctx: ConceptRenderContext) => ReactNode;
};

export default function ConceptFigure({
  spec,
  figcaptionNode,
  stepLabels,
  children,
}: ConceptFigureProps) {
  const { figureRef, t, activeStep, animState, isNarrow, selectStep, togglePlayPause } =
    useConceptTimeline(spec);

  const renderWide = isNarrow === null || !isNarrow;
  const renderNarrow = isNarrow === null || isNarrow;

  const isRunning = animState === 'running';
  const isAtRest = !isRunning && t >= spec.rest - 0.02;
  const playLabel = isRunning ? 'Pause' : isAtRest ? 'Replay' : 'Play';
  const playGlyph = isRunning ? 'II' : isAtRest ? '↻' : '▶';
  const activeBeat = spec.beats[activeStep];

  return (
    <figure
      ref={figureRef}
      className="concept-figure"
      data-testid={`concept-fig-${spec.id}`}
      data-anim-state={animState}
      data-active-step={activeStep}
    >
      <div className="concept-stage">
        {renderWide && (
          <div className="concept-svg-wide">{children({ t, mode: 'wide', activeStep })}</div>
        )}
        {renderNarrow && (
          <div className="concept-svg-narrow">{children({ t, mode: 'narrow', activeStep })}</div>
        )}
      </div>

      <div className="concept-controls">
        <div className="concept-steps" role="group" aria-label={`Figure ${spec.figureNumber} steps`}>
          {spec.beats.map((beat, idx) => {
            const stepIndex = idx as ConceptStepIndex;
            const isActive = activeStep === stepIndex;
            return (
              <button
                key={beat.label}
                type="button"
                className={isActive ? 'concept-step-btn is-active' : 'concept-step-btn'}
                aria-pressed={isActive}
                data-concept-step={stepIndex}
                onClick={() => selectStep(stepIndex)}
              >
                <span className="concept-step-num" aria-hidden="true">
                  {stepIndex + 1}
                </span>
                <span className="concept-step-label">
                  {stepLabels ? stepLabels[stepIndex] : beat.label}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="concept-play-btn"
          data-concept-play=""
          aria-label={`${playLabel} Figure ${spec.figureNumber} animation`}
          onClick={togglePlayPause}
        >
          <span className="concept-play-glyph" aria-hidden="true">
            {playGlyph}
          </span>
          <span className="concept-play-label">{playLabel}</span>
        </button>
      </div>

      <p className="concept-cap" aria-live="polite" data-concept-caption="">
        <span className="concept-cap-lead">
          {stepLabels ? stepLabels[activeStep] : activeBeat.label}.
        </span>{' '}
        {activeBeat.caption}
      </p>
      <figcaption className="concept-figcaption">
        {figcaptionNode ?? spec.figcaption}
      </figcaption>

      <noscript>
        <style>{'.concept-controls { display: none; }'}</style>
      </noscript>
    </figure>
  );
}
