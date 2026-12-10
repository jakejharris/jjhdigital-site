'use client';

import { useEffect, useState } from 'react';
import Die from '@/components/Die';
import EmailCopy from '@/components/EmailCopy';
import StudioButton, { type StudioButtonVariant } from '@/components/StudioButton';
import {
  allPalettes, describeMood, homepageMoods, moodForNumber, secretNumber,
} from '@/lib/homepage-design/choices';
import { site } from '@/lib/site';

const presetMoods = [
  { number: 1, short: 'Ivory' },
  { number: 19, short: 'Blueprint' },
  { number: 73, short: 'Carbon' },
  { number: 115, short: 'Midnight Grid' },
  { number: 103, short: 'Signal Dot' },
  { number: 147, short: 'Coral' },
  { number: secretNumber, short: 'No. 217 Foil' },
] as const;

const directions: ReadonlyArray<{
  id: StudioButtonVariant;
  name: string;
  tag: string;
  copy: string;
}> = [
  {
    id: 'decode',
    name: 'Direction A: Dot-Matrix Decode Rule',
    tag: 'Live on /',
    copy: 'Open editorial baseline matching the letterhead. Hover sweeps a deterministic dot-matrix decode wave across locked character slots while drawing an accent hairline and igniting the 5x5 pixel arrow. Press snaps 2px down; release springs back with a confirm pulse.',
  },
  {
    id: 'stamp',
    name: 'Direction B: Letterpress Pixel Stamp',
    tag: 'Specimen key',
    copy: 'Architectural 1px hairline plate with a solid 2px letterpress ink shadow and tabular specimen numerals. Hover lifts up-left and decodes; press stamps flat into its own shadow; release pops four pixel registration corners.',
  },
  {
    id: 'curtain',
    name: 'Direction C: Ink-Curtain Pixel Wipe',
    tag: 'Proof inversion',
    copy: 'Hairline proof frame with a left-to-right ink curtain wipe that cleanly inverts paper and ink while the decode wave crosses each letter. Press compresses into the accent ink; every state keeps >= 4.5:1 contrast across all 13 palettes.',
  },
];

function applyMoodNumber(number: number) {
  const mood = moodForNumber(number) ?? homepageMoods[0];
  const root = document.documentElement;
  root.dataset.palette = String(mood.style.palette);
  root.dataset.surface = String(mood.style.surface);
  root.dataset.tracking = String(mood.style.tracking);
}

export default function ButtonLab({ displayClassName }: { displayClassName: string }) {
  const [moodNo, setMoodNo] = useState(1);
  const [feelMode, setFeelMode] = useState(true);
  const [lastEvent, setLastEvent] = useState('Hover, press, or tap any button below.');
  const [rolls, setRolls] = useState(0);

  useEffect(() => {
    applyMoodNumber(moodNo);
  }, [moodNo]);

  useEffect(() => () => {
    applyMoodNumber(1);
  }, []);

  const currentMood = moodForNumber(moodNo) ?? homepageMoods[0];

  function rollMood() {
    const next = ((moodNo + 37) % homepageMoods.length) + 1;
    setRolls((n) => n + 1);
    setMoodNo(next);
  }

  return (
    <div className="button-lab">
      <header className="button-lab-header">
        <p className="button-lab-kicker">Temporary preview route (noindex, remove before merging to main)</p>
        <h1 className={`button-lab-title ${displayClassName}`}>Button Craft Lab</h1>
        <p className="button-lab-copy">
          Three tactile micro-animation directions for Models and Papers alongside {site.email}, live across every letterhead palette and paper surface.
        </p>
      </header>

      <div className="button-lab-toolbar" role="group" aria-label="Preview mood">
        {presetMoods.map((preset) => {
          const mood = moodForNumber(preset.number)!;
          const palette = allPalettes[mood.style.palette];
          return (
            <button
              key={preset.number}
              type="button"
              className="button-lab-chip"
              aria-pressed={moodNo === preset.number}
              onClick={() => setMoodNo(preset.number)}
            >
              <span
                className="button-lab-swatch"
                style={{ backgroundColor: palette.background, borderColor: palette.ink }}
                aria-hidden="true"
              />
              <span>{preset.short}</span>
            </button>
          );
        })}
        <button type="button" className="button-lab-chip" onClick={rollMood} aria-label="Cycle another mood">
          <Die pips={(rolls % 6) + 1} />
          <span>Cycle mood</span>
        </button>
      </div>

      <div className="button-lab-controls">
        <div className="button-lab-toolbar" style={{ paddingBottom: 0, borderBottom: 0 }} role="group" aria-label="Click behavior">
          <button
            type="button"
            className="button-lab-chip"
            aria-pressed={feelMode}
            onClick={() => setFeelMode(true)}
          >
            Feel mode (stay here)
          </button>
          <button
            type="button"
            className="button-lab-chip"
            aria-pressed={!feelMode}
            onClick={() => setFeelMode(false)}
          >
            Navigate mode (open routes)
          </button>
          <StudioButton href="/" label="Back to /" variant="decode" direction="back" />
        </div>
        <p className="button-lab-status" role="status" aria-label="Preview status" aria-live="polite">
          Mood No. {moodNo}: {describeMood(currentMood)} · {lastEvent}
        </p>
      </div>

      <div className="button-lab-grid">
        {directions.map((dir) => (
          <section key={dir.id} className="button-lab-specimen" aria-labelledby={`dir-${dir.id}`}>
            <div className="button-lab-meta">
              <h2 id={`dir-${dir.id}`} className="button-lab-name">{dir.name}</h2>
              <span className="button-lab-tag">{dir.tag}</span>
            </div>
            <p className="button-lab-copy">{dir.copy}</p>
            <div className="button-lab-row">
              <div className="letterhead-nav">
                <StudioButton
                  href="/models"
                  label="Models"
                  index="01"
                  variant={dir.id}
                  previewOnly={feelMode}
                  onEvent={(ev) => setLastEvent(`${dir.id} / Models: ${ev}`)}
                />
                <StudioButton
                  href="/papers"
                  label="Papers"
                  index="02"
                  variant={dir.id}
                  previewOnly={feelMode}
                  onEvent={(ev) => setLastEvent(`${dir.id} / Papers: ${ev}`)}
                />
              </div>
              <EmailCopy email={site.email} />
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
