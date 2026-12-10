# Design Doctrine

JJH DIGITAL looks like letterhead and turns out to be made of pixels. The page
is calm, classic, and easy to read. The name is the toy: poke it and it breaks
into pixels, re-sets itself in a new face on new paper, and settles back into
crisp type. Paper outside, pixels, voxels, and decode inside.

Scope: the public site (`/`, `/papers`, `/models`, and interactive figures). Developer controls are exempt.

## Space

- Gap tiers, fixed ratio 1:3:8: 8px inside a component, 24px between
  components, 64px between sections. No in-between values.
- Page margins are made of the section tier; excessive is correct.
- Group with gap alone. A border or background must carry meaning no gap
  can. A button is a control, not a card. The footer rule is letterhead's
  own line between the page and its fine print.
- On phones the tiers follow the screen's height as well as its width (see
  Phones); content fills the width minus 24px margins.

## Type

- Display type leads; body is 16px at ≤ 60ch
  and 1.6 leading, and fine print is 13px.
- Flush left, ragged right. Never centered, never justified.
- Recede by color, not size: non-focal text steps down one ink.
- On phones the body runs from 15px on the shortest screens to 18px, with
  1.5 leading; it never goes below 15px.
- The name is one line on desktop and two on phones, upright or on their
  side: JJH / DIGITAL. It fits a reserved masthead, so a wider face never
  pushes the paragraph or contact.

## Color

- One paper, one ink, at most one accent per view.
- Anything that must be read clears 4.5:1, over grid lines too.
- Plain, drafting, and dot paper share each palette's quiet grid ink.
- Colors travel as whole palettes; they never randomize one at a time.

## The name is the toy

- Six faces, twelve palettes, and three papers make 216 numbered moods.
  No. 1 is the original ivory letterhead, and a visit starts there unless a
  link names another. `/#147` opens No. 147, and the address follows along.
- The shuffle deals from a deck: no mood repeats until all 216 have been
  seen in one visit. Then comes No. 217 of 216, gold foil on black, the one
  that is not on the list. Nothing is stored between visits.
- Tap the name or roll the die. Space does the same; Shift + Space goes
  back through the exact moods you saw.
- The die has six faces for six typefaces and shows the one you are on.
  Foil gets seven pips, which no real die has.
- The die is a 44px control at the upper right of the masthead with an
  accessible name and keyboard hint. On desktop it has its own row; on
  phones it sits beside JJH. There is no second control.
- The colophon footer (the mood's number, face, and paper, and how many
  you have seen) is parked: `showColophon` in `components/Letterhead.tsx`
  brings it back.
- Printing the page gives real letterhead: the name at the top, the
  company, email, and address at the foot, and room to write.

## Motion

Motion is the content, never the wallpaper. Nothing moves on its own except
the name's one print pass on arrival.

- Arrival: the name prints left to right, letter by letter, like a
  dot-matrix head. If the page is slow to start, the name simply appears.
- Shuffle: each letter's pixels rearrange into the same letter of the next
  face while the letter hops, in a left-to-right wave. Every frame snaps to
  the pixel grid, so it reads as pixel art, not dust. Then crisp type returns.
- New paper spreads from the press as a circle. Every point on screen shows
  the whole old page or the whole new one, so ink keeps its contrast. Without
  View Transitions the paper swaps at once.
- Fast taps start from wherever the pixels are and never get lost.
  During a paper spread, they update the new sheet inside the same circle.
- Foil catches the light as the pointer moves.
- A failed font leaves the current mood intact; a slow font never paints
  half a mood. Reduced motion removes the print pass, the pixels, and the
  spreading paper; moods swap at once.
- The text is always the source of truth. The canvas only draws over it
  while letters move, and without scripts the page is plain letterhead.
- Decode passes: interactive controls, figure presets, dataset switches, and
  metric readouts use short, deterministic dot-matrix or character-decode
  sweeps drawn only from verified glyphs in the bundled Latin font subset.
  Every slot stays locked to its target width (tabular numerals and reserved
  character width) so nothing shifts during a pass. Decode never loops at
  idle, and `prefers-reduced-motion: reduce` bypasses it at once.

## Voxel craft and specimen figures

The same paper-and-ink grammar governs `/`, `/papers`, `/models`, and every
interactive figure. Paper outside, voxels and decode inside.

- Drafting surfaces: figures sit on the active palette's paper, ink, body,
  accent, and quiet grid tokens (`--homepage-background`, `--homepage-ink`,
  `--homepage-body`, `--homepage-accent`, `--homepage-grid`), using the same
  1:3:8 spacing, flush-left type, 1px hairline rules, and square architectural
  corners.
- Voxel geometry: 3D plots, icons, arrows, and callout markers use crisp,
  grid-snapped or stepped-voxel geometry (monolith pillars, cubic caps,
  drafting coordinate planes, translucent vellum volumes with hairline edges)
  rather than glossy gradients, blurred glassmorphism, or neon glow.
- Legibility over spectacle: every label, tick, and badge clears 4.5:1
  contrast and stays strictly inside its figure frame with collision
  resolution. On narrow screens, figures prioritize the focal result, upper
  bound, and active selection so callouts never crowd or clip while every
  data point remains directly inspectable.
- Zero idle burn: interactive scenes render on demand after arrival settles,
  pause when offscreen or hidden, and skip entrance or orbit motion when
  reduced motion is requested.

## Subpages

- Unlike the one-screen homepage on phones, subpages (`/papers`, `/models`,
  and specimen pages) scroll naturally while keeping the 24px phone margins,
  flush-left type, 1:3:8 spacing, and 44px touch targets.
- Every subpage stays readable and crawlable without JavaScript or WebGL:
  prose, metadata, and full tabular data render directly in server HTML
  beside or beneath any interactive figure.
- Isolate heavy interactive modules (such as WebGL scenes) behind lazy client
  boundaries so `/` never loads them and stays light.

## Phones

A phone gets the letterhead as one screen, like an app.

- Nothing scrolls and nothing is cut off, from an iPhone SE with Safari's
  bars showing (320 × 460) up, held upright or on its side.
- Type and spacing follow the screen's height as well as its width. On
  its side, the name and the address sit on the left and the note on the
  right.
- Taps never zoom and the page never bounces or pulls to refresh. Pinch
  zoom stays, and a page zoomed in or set in larger text scrolls instead of
  cutting anything off.

## Voice

Plain and true. Say what the company does. The fun lives in the experience,
not the words. No em dashes, no slogans, no claims the company cannot back.

## Restraint

- One focal element per viewport: the name. Everything else recedes.
- When something feels off, remove before resizing and resize before adding.

Anchors: a letterpress specimen sheet, a dot-matrix printer, an architectural
drafting plate, a book's colophon.
Never: dashboard density, a SaaS landing page, cards, blurred glassmorphism,
neon glow, ambient particles, or decoration that encodes nothing.
