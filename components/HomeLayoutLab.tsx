'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import Die from '@/components/Die';
import EmailCopy, { type EmailCopyVariant } from '@/components/EmailCopy';
import StudioButton from '@/components/StudioButton';
import { fontFamily, likedFonts, loadWordmarkFont } from '@/components/wordmark-shared';
import {
  createBounceBag,
  createCornerBag,
  DIE_BOUNCE_PROFILES,
  type BounceId,
  type DieCorner,
  type ShuffledBag,
} from '@/lib/die-physics';
import {
  allPalettes,
  homepageTypefaces,
  moodForNumber,
  secretNumber,
  surfaceTreatments,
  wordmarkTracking,
} from '@/lib/homepage-design/choices';
import { site } from '@/lib/site';

type LabMoodPreset = {
  id: string;
  label: string;
  edition: number;
};

const LAB_MOODS: readonly LabMoodPreset[] = [
  { id: 'ivory', label: 'Ivory (No. 1)', edition: 1 },
  { id: 'blueprint', label: 'Blueprint (No. 20)', edition: 20 },
  { id: 'carbon', label: 'Carbon (No. 77)', edition: 77 },
  { id: 'terracotta', label: 'Terracotta Grid (No. 173)', edition: 173 },
  { id: 'foil', label: 'Gold Foil (No. 217)', edition: secretNumber },
];

type PlacementId = 'p1' | 'p2' | 'p3';

const PLACEMENTS: readonly { id: PlacementId; label: string; title: string; note: string }[] = [
  {
    id: 'p1',
    label: 'P1 · Action-Row Right',
    title: 'Action-Row Right (Default · Live on /)',
    note: 'Anchored directly beneath the right edge of DIGITAL on the exact horizontal baseline of Models, Papers, and Email.',
  },
  {
    id: 'p2',
    label: 'P2 · Note-Right',
    title: 'Note-Right',
    note: 'Tucked quietly at the right edge of the blurb band, leaving the action row completely open.',
  },
  {
    id: 'p3',
    label: 'P3 · Sheet Corner',
    title: 'Sheet Corner Colophon',
    note: 'Anchored quietly at the bottom-right margin of the paper sheet like a press mark.',
  },
];

type VariationSpec = {
  id: 'v1' | 'v2' | 'v3' | 'v4';
  code: string;
  title: string;
  summary: string;
  emailVariant: EmailCopyVariant;
  mobileLayout: 'inline-all' | 'two-beat' | 'monogram-row';
  badge?: string;
};

const VARIATIONS: readonly VariationSpec[] = [
  {
    id: 'v1',
    code: 'V1',
    title: `Inline Reveal (Email → ${site.email})`,
    summary: `Desktop keeps Models › Papers › Email inline while phones give Email a full-width reveal runway below. Hover decodes & expands Email smoothly to ${site.email}; tap copies and reveals the full address.`,
    emailVariant: 'inline-reveal',
    mobileLayout: 'inline-all',
    badge: 'Inline hover + tap',
  },
  {
    id: 'v2',
    code: 'V2',
    title: `Click-to-Reveal (Email → ${site.email} + Copied)`,
    summary: `Calm Email label at rest with zero hover jump. Clicking or tapping decodes in-place into ${site.email} ✓ with Copied to clipboard beneath.`,
    emailVariant: 'click-reveal',
    mobileLayout: 'two-beat',
    badge: 'Selected · Live on /',
  },
  {
    id: 'v3',
    code: 'V3',
    title: 'Two-Beat Mobile + Full Address',
    summary: `Models › Papers › side-by-side on row 1 with the 3D die anchored right; full ${site.email} calm below on row 2. Desktop keeps all inline.`,
    emailVariant: 'full',
    mobileLayout: 'two-beat',
    badge: 'Full address at rest',
  },
  {
    id: 'v4',
    code: 'V4',
    title: 'Quiet Monogram Row (Models · Papers · Mail)',
    summary: 'Ultra-minimal single-row mobile bar with subtle dot-matrix decode, compact Mail trigger, click-to-copy reveal, and 3D die anchored right.',
    emailVariant: 'monogram',
    mobileLayout: 'monogram-row',
    badge: 'Single-row minimal',
  },
];

const PHONE_WIDTHS = [390, 402, 320] as const;

type MobileColumnVariantId = 'm1' | 'm2' | 'm3' | 'm4' | 'm5';

type MobileColumnSpec = {
  id: MobileColumnVariantId;
  code: string;
  title: string;
  summary: string;
  badge: string;
};

const MOBILE_COLUMN_VARIATIONS: readonly MobileColumnSpec[] = [
  {
    id: 'm1',
    code: 'M1',
    title: 'Single Column, No Die on Mobile',
    summary: 'JJH / DIGITAL, blurb, and Models / Papers / Email stacked in one clean vertical column. No die on mobile; tapping JJH DIGITAL rolls editions.',
    badge: 'No die on phones',
  },
  {
    id: 'm2',
    code: 'M2',
    title: 'Single Column, Die Bottom-Right',
    summary: 'Models, Papers, and Email stacked flush-left, with the 3D die anchored bottom-right on the Email row.',
    badge: 'Aligned with Email',
  },
  {
    id: 'm3',
    code: 'M3',
    title: 'Single Column, Die Top-Right Beside "JJH"',
    summary: 'Models, Papers, and Email stacked cleanly below, with the 3D die tucked into the open pocket beside the shorter JJH first line.',
    badge: 'Masthead pocket',
  },
  {
    id: 'm4',
    code: 'M4',
    title: 'Single Column, Die Bottom-Left Foot',
    summary: 'Models, Papers, and Email stacked cleanly, with the 3D die tucked quietly below Email as a colophon press mark.',
    badge: 'Press mark foot',
  },
  {
    id: 'm5',
    code: 'M5',
    title: 'Side-by-Side Models/Papers + Die Right (Current /)',
    summary: 'Direct side-by-side comparison with the live homepage phone layout: Models and Papers inline with the 3D die right, Email below.',
    badge: 'Current /',
  },
];

type StrokePresetId = '1.5' | '2' | '2.5' | '3';

const STROKE_PRESETS: readonly {
  id: StrokePresetId;
  label: string;
  stroke1x?: string;
  strokeLoupe?: string;
}[] = [
  { id: '1.5', label: '1.5px', stroke1x: '1.5px', strokeLoupe: '2px' },
  { id: '2', label: '2px', stroke1x: '2px', strokeLoupe: '2.67px' },
  { id: '2.5', label: '2.5px (Default)', strokeLoupe: '3.33px' },
  { id: '3', label: '3px', stroke1x: '3px', strokeLoupe: '4px' },
];

export default function HomeLayoutLab({ displayClassName }: { displayClassName: string }) {
  const [moodId, setMoodId] = useState<string>('terracotta');
  const [placement, setPlacement] = useState<PlacementId>('p1');
  const [phoneWidth, setPhoneWidth] = useState<(typeof PHONE_WIDTHS)[number]>(390);
  const [strokePreset, setStrokePreset] = useState<StrokePresetId>('2.5');
  const [testerPips, setTesterPips] = useState<number>(5);
  const [testerRoll, setTesterRoll] = useState<number>(0);
  const [forcedBounce, setForcedBounce] = useState<BounceId | undefined>(undefined);
  const [testerCorner, setTesterCorner] = useState<DieCorner | undefined>(undefined);
  const [lastBounce, setLastBounce] = useState<BounceId>('high-toss');
  const [placementRoll, setPlacementRoll] = useState<number>(0);
  const [placementPips, setPlacementPips] = useState<number>(5);
  const [variationRolls, setVariationRolls] = useState<Record<string, { roll: number; pips: number }>>({
    v1: { roll: 0, pips: 5 },
    v2: { roll: 0, pips: 5 },
    v3: { roll: 0, pips: 5 },
    v4: { roll: 0, pips: 5 },
    m2: { roll: 0, pips: 5 },
    m3: { roll: 0, pips: 5 },
    m4: { roll: 0, pips: 5 },
    m5: { roll: 0, pips: 5 },
  });
  const testerBounceBagRef = useRef<ShuffledBag<BounceId> | null>(null);
  const testerCornerBagRef = useRef<ShuffledBag<DieCorner> | null>(null);
  const lastBounceRef = useRef<BounceId | undefined>(undefined);
  const lastCornerRef = useRef<DieCorner | undefined>(undefined);

  // Warm the secondary display fonts used by Blueprint, Carbon, and Terracotta Grid.
  useEffect(() => {
    void loadWordmarkFont('Work Sans').catch(() => undefined);
    void loadWordmarkFont('Monoton').catch(() => undefined);
  }, []);

  const preset = LAB_MOODS.find((item) => item.id === moodId) ?? LAB_MOODS[0];
  const snapshot = moodForNumber(preset.edition)!;
  const palette = allPalettes[snapshot.style.palette];
  const surface = surfaceTreatments[snapshot.style.surface];
  const tracking = wordmarkTracking[snapshot.style.tracking];
  const isFoil = preset.edition === secretNumber;
  const moodFaceIndex = homepageTypefaces.findIndex((item) => item.fontName === snapshot.fontName);
  const moodPips = isFoil ? 7 : moodFaceIndex + 1;
  const fontObj = likedFonts.find((candidate) => candidate.name === snapshot.fontName);
  const wordmarkFamily = snapshot.fontName !== 'Cormorant Garamond' && fontObj
    ? fontFamily(fontObj)
    : undefined;

  // Keep specimen dice aligned when switching moods (e.g. showing 7-pip gold foil on No. 217).
  useEffect(() => {
    setTesterPips(moodPips);
    setPlacementPips(moodPips);
    setVariationRolls({
      v1: { roll: 0, pips: moodPips },
      v2: { roll: 0, pips: moodPips },
      v3: { roll: 0, pips: moodPips },
      v4: { roll: 0, pips: moodPips },
      m2: { roll: 0, pips: moodPips },
      m3: { roll: 0, pips: moodPips },
      m4: { roll: 0, pips: moodPips },
      m5: { roll: 0, pips: moodPips },
    });
  }, [moodPips]);

  const themeVars = {
    '--homepage-background': palette.background,
    '--homepage-ink': palette.ink,
    '--homepage-body': palette.body,
    '--homepage-accent': palette.accent,
    '--homepage-grid': palette.grid,
    '--homepage-surface-image': surface.image,
    '--homepage-surface-size': surface.size,
    '--homepage-wordmark-tracking': tracking.value,
  } as CSSProperties;

  const triggerBounce = useCallback((id?: BounceId) => {
    const bounceBag = (testerBounceBagRef.current ??= createBounceBag());
    const cornerBag = (testerCornerBagRef.current ??= createCornerBag());
    const nextBounce = id ?? bounceBag.next(lastBounceRef.current);
    const nextCorner = cornerBag.next(lastCornerRef.current);
    lastBounceRef.current = nextBounce;
    lastCornerRef.current = nextCorner;
    setForcedBounce(nextBounce);
    setTesterCorner(nextCorner);
    setLastBounce(nextBounce);
    setTesterPips((prev) => (isFoil ? 7 : (prev % 6) + 1));
    setTesterRoll((n) => n + 1);
  }, [isFoil]);

  const rollPlacementDie = useCallback(() => {
    setPlacementPips((prev) => (isFoil ? 7 : (prev % 6) + 1));
    setPlacementRoll((n) => n + 1);
  }, [isFoil]);

  const rollVariationDie = useCallback((id: string) => {
    setVariationRolls((prev) => {
      const curr = prev[id] ?? { roll: 0, pips: moodPips };
      return {
        ...prev,
        [id]: {
          roll: curr.roll + 1,
          pips: isFoil ? 7 : (curr.pips % 6) + 1,
        },
      };
    });
  }, [isFoil, moodPips]);

  const activeBounceMeta = DIE_BOUNCE_PROFILES.find((item) => item.id === lastBounce) ?? DIE_BOUNCE_PROFILES[0];
  const activePlacementMeta = PLACEMENTS.find((item) => item.id === placement) ?? PLACEMENTS[0];
  const activeStroke = STROKE_PRESETS.find((item) => item.id === strokePreset) ?? STROKE_PRESETS[2];

  return (
    <main className="letterhead lab-page" style={themeVars}>
      <div className="lab-shell">
        <header className="lab-header">
          <div className="lab-header-top">
            <StudioButton href="/" label="Back to JJH DIGITAL" direction="back" />
            <span className="lab-tag">Temporary Preview Lab · Not Indexed</span>
          </div>
          <h1 className="lab-title">3D Craps-Table Die &amp; Mobile Layout Lab</h1>
          <p className="lab-intro">
            Live interactive specimens across homepage moods. Click or hover controls, roll every 3D bounce trajectory, and inspect phone proportions directly.
          </p>
          <div className="lab-controls-bar" role="group" aria-label="Live mood switcher">
            {LAB_MOODS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="lab-chip"
                data-active={moodId === item.id ? 'true' : undefined}
                onClick={() => setMoodId(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>

        {/* Section 1: 3D Craps-Table Bounce Tester */}
        <section className="lab-section" aria-labelledby="bounce-tester-heading">
          <div className="lab-section-head">
            <h2 id="bounce-tester-heading" className="lab-section-title">1. Craps-Table 3D Bounce Tester</h2>
            <p className="lab-section-note">
              Six-faced CSS 3D cube with grounded contact shadow and 6 distinct bounce trajectories. Click the die or pick any physics profile below.
            </p>
          </div>
          <div className="lab-bounce-panel">
            <div className="lab-bounce-stage">
              <div className="lab-bounce-loupes">
                <div className="lab-die-pedestal">
                  <span className="lab-micro-label">Actual 1× (36px)</span>
                  <button
                    type="button"
                    className="mood-die lab-tester-die"
                    aria-label="Roll test die (actual size)"
                    onClick={() => triggerBounce(undefined)}
                  >
                    <span className="mood-die-glyph">
                      <Die
                        pips={testerPips}
                        rollSignal={testerRoll}
                        bounceId={forcedBounce}
                        corruptCorner={testerCorner}
                        size={36}
                        stroke={activeStroke.stroke1x}
                        onBounceStart={setLastBounce}
                      />
                    </span>
                  </button>
                </div>
                <div className="lab-die-pedestal">
                  <span className="lab-micro-label">Loupe (48px)</span>
                  <button
                    type="button"
                    className="mood-die lab-tester-die lab-tester-die-lg"
                    aria-label="Roll test die (loupe size)"
                    onClick={() => triggerBounce(undefined)}
                  >
                    <span className="mood-die-glyph">
                      <Die
                        pips={testerPips}
                        rollSignal={testerRoll}
                        bounceId={forcedBounce}
                        corruptCorner={testerCorner}
                        size={48}
                        stroke={activeStroke.strokeLoupe}
                      />
                    </span>
                  </button>
                </div>
              </div>
              <div className="lab-bounce-readout">
                <div className="lab-readout-title">
                  {activeBounceMeta.name} · {activeBounceMeta.duration}ms · {testerPips === 7 ? '7 pips (Foil)' : `${testerPips} ${testerPips === 1 ? 'pip' : 'pips'}`}
                  {testerCorner ? ` · Corner ${testerCorner.toUpperCase()}` : ''}
                </div>
                <div className="lab-readout-summary">{activeBounceMeta.summary}</div>
              </div>
            </div>
            <div className="lab-controls-bar" role="group" aria-label="Die stroke weight">
              <span className="lab-micro-label">Stroke:</span>
              {STROKE_PRESETS.map((presetItem) => (
                <button
                  key={presetItem.id}
                  type="button"
                  className="lab-chip"
                  data-active={strokePreset === presetItem.id ? 'true' : undefined}
                  onClick={() => setStrokePreset(presetItem.id)}
                >
                  {presetItem.label}
                </button>
              ))}
            </div>
            <div className="lab-bounce-buttons" role="group" aria-label="Bounce trajectories">
              <button
                type="button"
                className="lab-chip lab-chip-primary"
                onClick={() => triggerBounce(undefined)}
              >
                Roll Random
              </button>
              {DIE_BOUNCE_PROFILES.map((profile, idx) => (
                <button
                  key={profile.id}
                  type="button"
                  className="lab-chip"
                  data-active={lastBounce === profile.id && testerRoll > 0 ? 'true' : undefined}
                  onClick={() => triggerBounce(profile.id)}
                >
                  {idx + 1} · {profile.shortName}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Section 2: 3 Die Placement Variations */}
        <section className="lab-section" aria-labelledby="die-placement-heading">
          <div className="lab-section-head">
            <h2 id="die-placement-heading" className="lab-section-title">2. Die Placement Variations</h2>
            <p className="lab-section-note">
              Toggle between the bottom-right action-row placement and two quieter alternatives. Click the die inside the sheet to test it in place.
            </p>
          </div>
          <div className="lab-controls-bar" role="group" aria-label="Die placement variations">
            {PLACEMENTS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="lab-chip"
                data-active={placement === item.id ? 'true' : undefined}
                onClick={() => setPlacement(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="lab-placement-sheet" data-placement={placement}>
            <div className="lab-specimen-meta">
              <strong>{activePlacementMeta.title}</strong>
              <span>{activePlacementMeta.note}</span>
            </div>
            <div className="lab-sheet-canvas">
              <div className={`lab-mini-wordmark ${displayClassName}${isFoil ? ' lab-mini-foil' : ''}`} style={{ fontFamily: wordmarkFamily }}>
                JJH DIGITAL
              </div>
              <div className="lab-sheet-note-row">
                <p className="lab-mini-note">{site.description}</p>
                {placement === 'p2' && (
                  <div className="mood-controls lab-placement-die">
                    <button
                      type="button"
                      className="mood-die"
                      aria-label="Roll die in note-right placement"
                      onClick={rollPlacementDie}
                    >
                      <span className="mood-die-glyph">
                        <Die pips={placementPips} rollSignal={placementRoll} />
                      </span>
                    </button>
                  </div>
                )}
              </div>
              <div className="lab-sheet-action-row">
                <div className="lab-sheet-actions-left">
                  <StudioButton href="/models" label="Models" />
                  <StudioButton href="/papers" label="Papers" />
                  <EmailCopy email={site.email} variant="click-reveal" includeNoscript={false} />
                </div>
                {placement === 'p1' && (
                  <div className="mood-controls lab-placement-die">
                    <button
                      type="button"
                      className="mood-die"
                      aria-label="Roll die in action-row placement"
                      onClick={rollPlacementDie}
                    >
                      <span className="mood-die-glyph">
                        <Die pips={placementPips} rollSignal={placementRoll} />
                      </span>
                    </button>
                  </div>
                )}
              </div>
              {placement === 'p3' && (
                <div className="lab-sheet-corner-die">
                  <div className="mood-controls">
                    <button
                      type="button"
                      className="mood-die"
                      aria-label="Roll die in sheet corner placement"
                      onClick={rollPlacementDie}
                    >
                      <span className="mood-die-glyph">
                        <Die pips={placementPips} rollSignal={placementRoll} />
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Section 3: 4 Mobile & Desktop Action-Row + Email Variations */}
        <section className="lab-section" aria-labelledby="variations-heading">
          <div className="lab-section-head">
            <h2 id="variations-heading" className="lab-section-title">3. Mobile &amp; Desktop Action-Row + Email Variations</h2>
            <p className="lab-section-note">
              Every variation puts Models and Papers side-by-side on phones and lets you hover, click, and copy the email live.
            </p>
          </div>
          <div className="lab-controls-bar lab-width-bar" role="group" aria-label="Phone frame width">
            <span className="lab-micro-label">Phone Frame:</span>
            {PHONE_WIDTHS.map((w) => (
              <button
                key={w}
                type="button"
                className="lab-chip"
                data-active={phoneWidth === w ? 'true' : undefined}
                onClick={() => setPhoneWidth(w)}
              >
                {w}px
              </button>
            ))}
          </div>

          <div className="lab-variation-grid">
            {VARIATIONS.map((v) => {
              const dieState = variationRolls[v.id] ?? { roll: 0, pips: moodPips };
              return (
                <article key={v.id} className="lab-variation-card">
                  <header className="lab-variation-head">
                    <div className="lab-variation-title-row">
                      <span className="lab-variation-code">{v.code}</span>
                      <h3 className="lab-variation-title">{v.title}</h3>
                    </div>
                    {v.badge && <span className="lab-variation-badge">{v.badge}</span>}
                    <p className="lab-variation-summary">{v.summary}</p>
                  </header>

                  {/* Phone-width specimen frame */}
                  <div className="lab-phone-viewport-wrap">
                    <div className="lab-micro-label">Phone Specimen <span className="lab-width-bar">({phoneWidth}px)</span></div>
                    <div
                      className="lab-phone-frame"
                      style={{ '--lab-phone-w': `${phoneWidth}px` } as CSSProperties}
                    >
                      <div className={`lab-phone-wordmark ${displayClassName}${isFoil ? ' lab-mini-foil' : ''}`} style={{ fontFamily: wordmarkFamily }}>
                        <span>JJH</span>
                        <span>DIGITAL</span>
                      </div>
                      <p className="lab-phone-note">{site.description}</p>

                      <div className={`lab-phone-bar lab-phone-bar-${v.mobileLayout}`}>
                        {v.mobileLayout === 'inline-all' && (
                          <>
                            <nav className="lab-phone-nav" aria-label={`${v.code} studio links`}>
                              <StudioButton href="/models" label="Models" />
                              <StudioButton href="/papers" label="Papers" />
                            </nav>
                            <div className="mood-controls lab-phone-die">
                              <button
                                type="button"
                                className="mood-die"
                                aria-label={`Roll ${v.code} die`}
                                onClick={() => rollVariationDie(v.id)}
                              >
                                <span className="mood-die-glyph">
                                  <Die pips={dieState.pips} rollSignal={dieState.roll} />
                                </span>
                              </button>
                            </div>
                            <div className="lab-phone-inline-email">
                              <EmailCopy email={site.email} variant={v.emailVariant} includeNoscript={false} />
                            </div>
                          </>
                        )}

                        {v.mobileLayout === 'two-beat' && (
                          <>
                            <div className="lab-phone-two-beat-top">
                              <nav className="lab-phone-nav" aria-label={`${v.code} studio links`}>
                                <StudioButton href="/models" label="Models" />
                                <StudioButton href="/papers" label="Papers" />
                              </nav>
                              <div className="mood-controls lab-phone-die">
                                <button
                                  type="button"
                                  className="mood-die"
                                  aria-label={`Roll ${v.code} die`}
                                  onClick={() => rollVariationDie(v.id)}
                                >
                                  <span className="mood-die-glyph">
                                    <Die pips={dieState.pips} rollSignal={dieState.roll} />
                                  </span>
                                </button>
                              </div>
                            </div>
                            <div className="lab-phone-two-beat-bottom">
                              <EmailCopy email={site.email} variant={v.emailVariant} includeNoscript={false} />
                            </div>
                          </>
                        )}

                        {v.mobileLayout === 'monogram-row' && (
                          <div className="lab-phone-monogram-wrap">
                            <div className="lab-phone-monogram-items">
                              <StudioButton href="/models" label="Models" className="lab-monogram-btn" />
                              <span className="lab-monogram-sep" aria-hidden="true">·</span>
                              <StudioButton href="/papers" label="Papers" className="lab-monogram-btn" />
                              <span className="lab-monogram-sep" aria-hidden="true">·</span>
                              <EmailCopy email={site.email} variant="monogram" shortLabel="Mail" includeNoscript={false} />
                            </div>
                            <div className="mood-controls lab-phone-die">
                              <button
                                type="button"
                                className="mood-die"
                                aria-label={`Roll ${v.code} die`}
                                onClick={() => rollVariationDie(v.id)}
                              >
                                <span className="mood-die-glyph">
                                  <Die pips={dieState.pips} rollSignal={dieState.roll} />
                                </span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Desktop action-row specimen */}
                  <div className="lab-desktop-strip-wrap">
                    <div className="lab-micro-label">Desktop Row</div>
                    <div className="lab-desktop-strip">
                      <div className="lab-desktop-strip-left">
                        <StudioButton href="/models" label="Models" />
                        <StudioButton href="/papers" label="Papers" />
                        <EmailCopy
                          email={site.email}
                          variant={v.emailVariant}
                          shortLabel={v.mobileLayout === 'monogram-row' ? 'Mail' : 'Email'}
                          includeNoscript={false}
                        />
                      </div>
                      <div className="mood-controls">
                        <button
                          type="button"
                          className="mood-die"
                          aria-label={`Roll ${v.code} desktop die`}
                          onClick={() => rollVariationDie(v.id)}
                        >
                          <span className="mood-die-glyph">
                            <Die pips={dieState.pips} rollSignal={dieState.roll} />
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Section 4: Mobile Single-Column & Die Placement Variations */}
        <section className="lab-section" aria-labelledby="mobile-column-heading">
          <div className="lab-section-head">
            <h2 id="mobile-column-heading" className="lab-section-title">4. Mobile Single-Column &amp; Die Placement Variations</h2>
            <p className="lab-section-note">
              Compare Models, Papers, and click-to-reveal Email stacked in one clean vertical column with different mobile die placements (including no die on phones) alongside the current phone layout.
            </p>
          </div>
          <div className="lab-controls-bar lab-width-bar" role="group" aria-label="Section 4 phone frame width">
            <span className="lab-micro-label">Phone Frame:</span>
            {PHONE_WIDTHS.map((w) => (
              <button
                key={w}
                type="button"
                className="lab-chip"
                data-active={phoneWidth === w ? 'true' : undefined}
                onClick={() => setPhoneWidth(w)}
              >
                {w}px
              </button>
            ))}
          </div>

          <div className="lab-variation-grid">
            {MOBILE_COLUMN_VARIATIONS.map((m) => {
              const dieState = variationRolls[m.id] ?? { roll: 0, pips: moodPips };
              const cycleLabMood = () => {
                const idx = LAB_MOODS.findIndex((item) => item.id === moodId);
                const next = LAB_MOODS[(idx + 1) % LAB_MOODS.length];
                setMoodId(next.id);
              };

              return (
                <article key={m.id} className="lab-variation-card" data-mobile-variant={m.id}>
                  <header className="lab-variation-head">
                    <div className="lab-variation-title-row">
                      <span className="lab-variation-code">{m.code}</span>
                      <h3 className="lab-variation-title">{m.title}</h3>
                    </div>
                    <span className="lab-variation-badge">{m.badge}</span>
                    <p className="lab-variation-summary">{m.summary}</p>
                  </header>

                  <div className="lab-phone-viewport-wrap">
                    <div className="lab-micro-label">Phone Specimen <span className="lab-width-bar">({phoneWidth}px)</span></div>
                    <div
                      className="lab-phone-frame"
                      style={{ '--lab-phone-w': `${phoneWidth}px` } as CSSProperties}
                    >
                      {m.id === 'm1' ? (
                        <button
                          type="button"
                          className={`lab-phone-wordmark-btn ${displayClassName}${isFoil ? ' lab-mini-foil' : ''}`}
                          style={{ fontFamily: wordmarkFamily }}
                          aria-label="JJH DIGITAL, tap to cycle edition"
                          onClick={cycleLabMood}
                        >
                          <span>JJH</span>
                          <span>DIGITAL</span>
                        </button>
                      ) : m.id === 'm3' ? (
                        <div className="lab-phone-masthead-top-die">
                          <div className={`lab-phone-wordmark ${displayClassName}${isFoil ? ' lab-mini-foil' : ''}`} style={{ fontFamily: wordmarkFamily }}>
                            <span>JJH</span>
                            <span>DIGITAL</span>
                          </div>
                          <div className="mood-controls lab-phone-top-die">
                            <button
                              type="button"
                              className="mood-die"
                              aria-label={`Roll ${m.code} die`}
                              onClick={() => rollVariationDie(m.id)}
                            >
                              <span className="mood-die-glyph">
                                <Die pips={dieState.pips} rollSignal={dieState.roll} />
                              </span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className={`lab-phone-wordmark ${displayClassName}${isFoil ? ' lab-mini-foil' : ''}`} style={{ fontFamily: wordmarkFamily }}>
                          <span>JJH</span>
                          <span>DIGITAL</span>
                        </div>
                      )}

                      <p className="lab-phone-note">{site.description}</p>

                      <div className="lab-phone-bar">
                        {m.id === 'm1' && (
                          <div className="lab-phone-col">
                            <StudioButton href="/models" label="Models" />
                            <StudioButton href="/papers" label="Papers" />
                            <EmailCopy email={site.email} variant="click-reveal" includeNoscript={false} />
                          </div>
                        )}

                        {m.id === 'm2' && (
                          <div className="lab-phone-col">
                            <StudioButton href="/models" label="Models" />
                            <StudioButton href="/papers" label="Papers" />
                            <div className="lab-phone-col-bottom-row">
                              <EmailCopy email={site.email} variant="click-reveal" includeNoscript={false} />
                              <div className="mood-controls lab-phone-die">
                                <button
                                  type="button"
                                  className="mood-die"
                                  aria-label={`Roll ${m.code} die`}
                                  onClick={() => rollVariationDie(m.id)}
                                >
                                  <span className="mood-die-glyph">
                                    <Die pips={dieState.pips} rollSignal={dieState.roll} />
                                  </span>
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {m.id === 'm3' && (
                          <div className="lab-phone-col">
                            <StudioButton href="/models" label="Models" />
                            <StudioButton href="/papers" label="Papers" />
                            <EmailCopy email={site.email} variant="click-reveal" includeNoscript={false} />
                          </div>
                        )}

                        {m.id === 'm4' && (
                          <div className="lab-phone-col">
                            <StudioButton href="/models" label="Models" />
                            <StudioButton href="/papers" label="Papers" />
                            <EmailCopy email={site.email} variant="click-reveal" includeNoscript={false} />
                            <div className="lab-phone-foot-die">
                              <div className="mood-controls">
                                <button
                                  type="button"
                                  className="mood-die"
                                  aria-label={`Roll ${m.code} die`}
                                  onClick={() => rollVariationDie(m.id)}
                                >
                                  <span className="mood-die-glyph">
                                    <Die pips={dieState.pips} rollSignal={dieState.roll} />
                                  </span>
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {m.id === 'm5' && (
                          <>
                            <div className="lab-phone-two-beat-top">
                              <nav className="lab-phone-nav" aria-label={`${m.code} studio links`}>
                                <StudioButton href="/models" label="Models" />
                                <StudioButton href="/papers" label="Papers" />
                              </nav>
                              <div className="mood-controls lab-phone-die">
                                <button
                                  type="button"
                                  className="mood-die"
                                  aria-label={`Roll ${m.code} die`}
                                  onClick={() => rollVariationDie(m.id)}
                                >
                                  <span className="mood-die-glyph">
                                    <Die pips={dieState.pips} rollSignal={dieState.roll} />
                                  </span>
                                </button>
                              </div>
                            </div>
                            <div className="lab-phone-two-beat-bottom">
                              <EmailCopy email={site.email} variant="click-reveal" includeNoscript={false} />
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
