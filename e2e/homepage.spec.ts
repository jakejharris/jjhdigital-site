import { expect, test, type Page } from '@playwright/test';
import {
  allPalettes, describeMood, foilPalette, homepageMoods, homepagePalettes, homepageTypefaces,
  moodForNumber, moodNumber, nextHomepageMood, secretNumber, surfaceTreatments,
} from '../lib/homepage-design/choices';

const fonts = ['Work Sans', 'Gloock', 'Unbounded', 'Monoton', 'Bebas Neue'];
const type = (page: Page) => page.locator('.wordmark-type');
const name = (page: Page) => page.getByRole('button', { name: 'JJH DIGITAL, change the mood' });
const die = (page: Page) => page.getByRole('button', { name: 'Roll the die' });
const status = (page: Page) => page.getByRole('status', { name: 'Mood' });

async function paper(page: Page) {
  return page.locator('html').evaluate((el) => getComputedStyle(el).getPropertyValue('--homepage-background').trim());
}
async function warmFonts(page: Page) {
  await page.waitForFunction((families) => families.every((font) =>
    [...document.fonts].some((face) => face.family.replaceAll('"', '') === font && face.status === 'loaded')
  ), fonts);
}
// The mood on screen, read from what a visitor sees or shares: the address,
// the die, the paper, and the face.
async function expectMood(page: Page, number: number) {
  const mood = moodForNumber(number)!;
  if (number === 1) await expect(page).not.toHaveURL(/#/);
  else await expect(page).toHaveURL(new RegExp(`#${number}$`));
  const face = homepageTypefaces.findIndex((candidate) => candidate.fontName === mood.fontName) + 1;
  await expect(page.locator('.die')).toHaveAttribute('data-pips', String(number === secretNumber ? 7 : face));
  await expect.poll(() => paper(page)).toBe(allPalettes[mood.style.palette].background);
  // Next gives the default local font a generated family name.
  if (mood.fontName !== 'Cormorant Garamond') await expect(type(page)).toHaveCSS('font-family', new RegExp(mood.fontName));
}
// The print pass is done and no letter is mid-flight.
async function settled(page: Page) {
  await page.waitForFunction(() => !document.documentElement.classList.contains('intro') &&
    !document.querySelector('.masthead')?.hasAttribute('data-morphing'));
}
// Steers the deck: finds the random draws that deal these editions in order.
async function dealNext(page: Page, from: number, seen: number[], targets: number[]) {
  const dealt = new Set(seen);
  let current = moodForNumber(from)!;
  const draws = targets.map((target) => {
    const draw = Array.from({ length: 512 }, (_, k) => (k + .5) / 512)
      .find((value) => moodNumber(nextHomepageMood(current, dealt, () => value)) === target);
    if (draw === undefined) throw new Error(`No draw deals No. ${target}`);
    current = moodForNumber(target)!;
    dealt.add(target);
    return draw;
  });
  await page.evaluate((values) => { Math.random = () => values.shift() ?? 0; }, draws);
}
async function expectFits(page: Page) {
  const sizes = await type(page).evaluate((el) => ({
    type: el.scrollWidth,
    glyphLine: Math.max(...Array.from(el.children, (child) => child.getBoundingClientRect().width)),
    available: el.parentElement!.clientWidth,
    page: document.documentElement.scrollWidth,
    viewport: innerWidth,
  }));
  expect(sizes.type).toBeLessThanOrEqual(sizes.available);
  expect(sizes.glyphLine).toBeLessThanOrEqual(sizes.available);
  expect(sizes.page).toBeLessThanOrEqual(sizes.viewport);
  const words = page.locator('.wordmark-type > span');
  const first = (await words.nth(0).boundingBox())!;
  const second = (await words.nth(1).boundingBox())!;
  const stacked = await page.evaluate(() =>
    matchMedia('(max-width: 639px), (max-height: 500px) and (orientation: landscape)').matches
  );
  if (stacked) {
    // On phones JJH and DIGITAL stack flush-left on two lines.
    expect(Math.abs(second.x - first.x)).toBeLessThanOrEqual(2);
    expect(second.y).toBeGreaterThan(first.y + first.height * .5);
  } else {
    // On desktop JJH and DIGITAL sit on one baseline with a visible word space.
    expect(second.x - (first.x + first.width)).toBeGreaterThan(0);
    expect(Math.abs(second.y - first.y)).toBeLessThanOrEqual(1);
    expect(Math.abs((second.y + second.height) - (first.y + first.height))).toBeLessThanOrEqual(1);
  }
  if (await die(page).isVisible()) {
    const control = (await die(page).boundingBox())!;
    const content = (await page.locator('.letterhead-content').boundingBox())!;
    const note = (await page.locator('.letterhead-note').boundingBox())!;
    const papers = (await page.locator('.letterhead-nav a[href="/papers"]').boundingBox())!;
    expect(Math.abs(control.x + control.width - (content.x + content.width))).toBeLessThan(1.5);
    // The 3D die sits at the bottom-right of the letterhead block, clear below the wordmark and blurb, and right of Papers.
    expect(control.y, 'the die stays clear below JJH').toBeGreaterThanOrEqual(first.y + first.height - 1);
    expect(control.y, 'the die stays clear below DIGITAL').toBeGreaterThanOrEqual(second.y + second.height - 1);
    expect(control.y, 'the die stays clear below the note').toBeGreaterThanOrEqual(note.y + note.height - 1);
    expect(control.x, 'the die stays clear to the right of Papers').toBeGreaterThanOrEqual(papers.x + papers.width - 1);
  }
}
// The paragraph and the contact never move when the mood changes.
async function readingLayout(page: Page) {
  return Promise.all([
    page.locator('.letterhead-note').boundingBox(),
    page.locator('.letterhead-contact').boundingBox(),
  ]);
}
// Phones: the whole letterhead is one screen. Nothing scrolls, nothing is cut
// off, the type stays readable, and the die keeps its touch target.
async function expectOneScreen(page: Page) {
  const fit = await page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const parts = [
      '.wordmark-type',
      '.mood-die',
      '.letterhead-note p',
      '.letterhead-nav a[href="/models"]',
      '.letterhead-nav a[href="/papers"]',
      '.homepage-email-button',
      '.email-feedback',
    ];
    return {
      scroll: document.documentElement.scrollHeight - innerHeight,
      sideways: document.documentElement.scrollWidth - innerWidth,
      offscreen: parts.filter((selector) => {
        const r = box(selector);
        return r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth;
      }),
      body: parseFloat(getComputedStyle(document.querySelector('.letterhead-note p')!).fontSize),
      modelsFont: parseFloat(getComputedStyle(document.querySelector('.letterhead-nav a[href="/models"]')!).fontSize),
      emailFont: parseFloat(getComputedStyle(document.querySelector('.homepage-email-button')!).fontSize),
      die: box('.mood-die').height,
      modelsHeight: box('.letterhead-nav a[href="/models"]').height,
      papersHeight: box('.letterhead-nav a[href="/papers"]').height,
    };
  });
  expect(fit.scroll).toBeLessThanOrEqual(0);
  expect(fit.sideways).toBeLessThanOrEqual(0);
  expect(fit.offscreen).toEqual([]);
  expect(fit.body).toBeGreaterThanOrEqual(13.5);
  expect(fit.body).toBeLessThanOrEqual(14.5);
  expect(fit.modelsFont).toBe(15);
  expect(fit.emailFont).toBe(15);
  expect(fit.die).toBeGreaterThanOrEqual(44);
  expect(fit.modelsHeight).toBeGreaterThanOrEqual(44);
  expect(fit.papersHeight).toBeGreaterThanOrEqual(44);
  await expectFits(page);
}

for (const width of [320, 1440]) {
  test(`all 216 moods and the one extra render at ${width}px, and undo restores an exact mood`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await warmFonts(page);
    await settled(page);
    await page.evaluate(() => { Math.random = () => 0; });
    const layout = await readingLayout(page);
    const rendered = new Set<string>();

    // The smallest draw deals the whole deck in number order.
    for (const [index, mood] of homepageMoods.entries()) {
      await expectMood(page, index + 1);
      const palette = homepagePalettes[mood.style.palette];
      const surface = surfaceTreatments[mood.style.surface];
      const css = await type(page).evaluate((el) => {
        const root = getComputedStyle(document.documentElement);
        return {
          font: getComputedStyle(el).fontFamily,
          paper: root.getPropertyValue('--homepage-background').trim(),
          surface: root.getPropertyValue('--homepage-surface-image').trim(),
          paintedSurface: getComputedStyle(document.querySelector('.letterhead')!).backgroundImage,
        };
      });
      // Next gives the default local font a generated family name.
      if (mood.fontName !== 'Cormorant Garamond') expect(css.font).toContain(mood.fontName);
      expect(css.paper).toBe(palette.background);
      expect(css.surface).toBe(surface.image.replaceAll('var(--homepage-grid)', palette.grid));
      expect(css.paintedSurface === 'none').toBe(surface.image === 'none');
      rendered.add(JSON.stringify(css));
      await expectFits(page);
      expect(await readingLayout(page)).toEqual(layout);
      await die(page).evaluate((button: HTMLButtonElement) => button.click());
    }
    expect(rendered.size).toBe(216);

    // With every mood seen, the deck deals the one that is not on the list.
    await expectMood(page, 217);
    await expect(status(page)).toHaveText('No. 217 of 216. Gold foil.');
    expect(await paper(page)).toBe(foilPalette.background);
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('JJH DIGITAL');
    await expectFits(page);
    expect(await readingLayout(page)).toEqual(layout);

    await die(page).press('Shift+Space');
    await expectMood(page, 216);
    await expect(status(page)).toHaveText(`No. 216: ${describeMood(homepageMoods[215])}, restored.`);
    // A new round starts after the foil edition.
    await die(page).evaluate((button: HTMLButtonElement) => button.click());
    await expectMood(page, 1);
  });
}

for (const width of [320, 321, 390, 639, 640, 768, 1440]) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 900 }, hasTouch: width < 1000 });

    test('the name and the die change the whole letterhead without moving the reading layout; undo walks back', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const response = await page.goto('/');
      expect(response?.status()).toBe(200);
      expect(response?.headers()['content-security-policy']).toContain("default-src 'self'");
      await expect(page).toHaveTitle('JJH DIGITAL | AI Studio');
      await expect(page.getByRole('heading', { name: 'JJH DIGITAL' })).toBeVisible();
      await expect(type(page)).toHaveText('JJH DIGITAL');
      await expect(page.locator('.wordmark-llc')).toHaveCount(0);
      await expect(page.getByText('Local style lab')).toHaveCount(0);
      await warmFonts(page);
      await settled(page);
      await expectMood(page, 1);
      // The colophon footer is parked for now.
      await expect(page.locator('.colophon, .colophon-progress')).toHaveCount(0);
      await expect(page.locator('.letterhead-footer')).toBeHidden();
      await expectFits(page);
      if (width < 640) await expectOneScreen(page);
      const initialType = await type(page).evaluate((el) => getComputedStyle(el).fontFamily);
      const layout = await readingLayout(page);
      const words = page.locator('.wordmark-type > span');
      const bodySize = await page.locator('.letterhead-note p').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      const displaySize = await type(page).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(displaySize).toBeGreaterThan(bodySize * 2);
      await expect(words.nth(0)).toHaveCSS('font-family', initialType);
      await expect(words.nth(1)).toHaveCSS('font-family', initialType);
      await expect(page.locator('.mood-controls button')).toHaveCount(1);
      expect((await die(page).boundingBox())!.width).toBeGreaterThanOrEqual(44);
      expect((await die(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await expect(page.locator('.die')).toHaveAttribute('data-pips', '1');

      // One mood for each other face, each on its own paper.
      const editions = [20, 39, 58, 77, 96];
      await dealNext(page, 1, [1], editions);
      for (const [index, number] of editions.entries()) {
        const control = index % 2 === 0 ? die(page) : name(page);
        if (width < 1000) await control.tap();
        else await control.click();
        const mood = moodForNumber(number)!;
        await expectMood(page, number);
        const ink = await type(page).evaluate((el) => getComputedStyle(el).color);
        await expect(type(page)).toHaveCSS('font-family', new RegExp(mood.fontName));
        await expect(words.nth(1)).toHaveCSS('font-family', new RegExp(mood.fontName));
        await expect(words.nth(1)).toHaveCSS('color', ink);
        await expect(page.locator('.die')).toHaveAttribute('data-pips', String(index + 2));
        expect(await paper(page)).toBe(homepagePalettes[mood.style.palette].background);
        await expectFits(page);
        expect(await readingLayout(page)).toEqual(layout);
      }
      await expect(page).toHaveURL(/#96$/);

      await die(page).press('Shift+Space');
      await expect(type(page)).toHaveCSS('font-family', /Monoton/);
      for (let i = 0; i < editions.length - 1; i++) await name(page).press('Shift+Space');
      await expectMood(page, 1);
      await expect(type(page)).toHaveCSS('font-family', initialType);
      await expect(words.nth(1)).toHaveCSS('font-family', initialType);
      await expectFits(page);
      expect(await readingLayout(page)).toEqual(layout);
      expect(errors).toEqual([]);
    });
  });
}

test.describe('motion', () => {
  test('reuses settled glyphs, resamples after resize, and bounds the phone bitmap', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
    const page = await context.newPage();
    await page.addInitScript(() => {
      const read = CanvasRenderingContext2D.prototype.getImageData;
      Object.assign(window, { glyphReads: 0 });
      CanvasRenderingContext2D.prototype.getImageData = function (...args: Parameters<typeof read>) {
        (window as unknown as { glyphReads: number }).glyphReads++;
        return read.apply(this, args);
      };
    });
    await page.goto('/');
    await warmFonts(page);
    await settled(page);
    await dealNext(page, 1, [1], [2, 3, 4]);
    await die(page).click();
    await settled(page);
    const reads = () => page.evaluate(() => (window as unknown as { glyphReads: number }).glyphReads);
    const before = await reads();
    await die(page).click();
    await settled(page);
    // Only the new face needs rasterizing; the previous destination is still valid.
    expect(await reads() - before).toBe(10);

    await page.setViewportSize({ width: 320, height: 844 });
    await expectFits(page);
    const resized = await reads();
    await die(page).click();
    await settled(page);
    // Resizing changed both layouts, so the old sample must not survive it.
    expect(await reads() - resized).toBe(20);
    await expectFits(page);
    const bitmap = await page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
      const box = canvas.getBoundingClientRect();
      return { width: canvas.width, height: canvas.height, cssWidth: box.width, cssHeight: box.height };
    });
    expect(bitmap.width).toBe(Math.round(bitmap.cssWidth * 2));
    expect(bitmap.height).toBe(Math.round(bitmap.cssHeight * 2));
    await context.close();
  });

  for (const width of [390, 1440]) {
    test(`at ${width}px the name prints on arrival and re-sets as pixels on a roll, then settles crisp`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.setViewportSize({ width, height: 844 });
      await page.addInitScript(() => {
        const passes: string[] = [];
        Object.assign(window, { passes });
        new MutationObserver((records) => {
          for (const record of records) {
            if ((record.target as Element).hasAttribute('data-morphing')) passes.push('start');
          }
        }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-morphing'] });
      });
      await page.goto('/');
      await settled(page);
      // One print pass on arrival.
      expect(await page.evaluate(() => (window as unknown as { passes: string[] }).passes.length)).toBe(1);
      await expect(type(page)).toHaveCSS('opacity', '1');
      await expect(page.locator('.wordmark-pixels')).toHaveCSS('opacity', '0');

      await warmFonts(page);
      await dealNext(page, 1, [1], [21]);
      await die(page).click();
      await expect(page.locator('.masthead')).toHaveAttribute('data-morphing', 'true');
      const lit = await page.locator('.wordmark-pixels').evaluate((canvas: HTMLCanvasElement) => {
        const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
        let count = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i]) count++;
        return count;
      });
      expect(lit).toBeGreaterThan(500);
      await settled(page);
      await expectMood(page, 21);
      await expect(type(page)).toHaveCSS('font-family', /Gloock/);
      await expect(type(page)).toHaveCSS('opacity', '1');
      await expect(page.locator('.wordmark-pixels')).toHaveCSS('opacity', '0');
      await expectFits(page);
      expect(errors).toEqual([]);
    });
  }

  test('new paper spreads from the press, and fast rolls all count while it does', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await settled(page);
    await warmFonts(page);
    await dealNext(page, 1, [1], [20]);
    const spread = page.evaluate(() => new Promise<boolean>((resolve) => {
      const look = () => {
        const spreading = document.getAnimations().some((animation) =>
          (animation.effect as KeyframeEffect | null)?.pseudoElement === '::view-transition-new(root)');
        if (spreading) resolve(true);
        else requestAnimationFrame(look);
      };
      look();
      setTimeout(() => resolve(false), 3000);
    }));
    await die(page).click();
    expect(await spread).toBe(true);
    expect(await page.evaluate(() => document.getAnimations().some((animation) =>
      (animation.effect as KeyframeEffect | null)?.pseudoElement === '::view-transition-group(root)'
    ))).toBe(false);
    await settled(page);
    expect(await paper(page)).toBe('#1738cd');

    const box = (await die(page).boundingBox())!;
    for (let i = 0; i < 6; i++) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(60);
    }
    // After No. 20, the smallest draws deal 21 to 26: all six taps counted.
    await expect(page).toHaveURL(/#26$/);
    await settled(page);
    await expect(type(page)).toHaveCSS('opacity', '1');
    await expectFits(page);
    expect(errors).toEqual([]);
  });

  test('caches all six faces across rapid shuffles and renders metallic gold foil pixels on No. 217', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(() => {
      const read = CanvasRenderingContext2D.prototype.getImageData;
      Object.assign(window, { glyphReads: 0 });
      CanvasRenderingContext2D.prototype.getImageData = function (...args: Parameters<typeof read>) {
        (window as unknown as { glyphReads: number }).glyphReads++;
        return read.apply(this, args);
      };
    });
    await page.goto('/');
    await warmFonts(page);
    await settled(page);

    // Visit the other five faces once so all six are cached at this viewport.
    await page.evaluate(() => { Math.random = () => 0; });
    for (let i = 0; i < 5; i++) {
      await die(page).click();
      await settled(page);
    }
    const reads = () => page.evaluate(() => (window as unknown as { glyphReads: number }).glyphReads);
    const warmStart = await reads();

    // Rapidly spam-click across 10 more moods: every face should hit the cache.
    for (let i = 0; i < 10; i++) {
      await name(page).evaluate((btn: HTMLButtonElement) => btn.click());
      await page.waitForTimeout(45);
    }
    await settled(page);
    expect(await reads() - warmStart).toBe(0);
    await expect(type(page)).toHaveCSS('opacity', '1');

    // Morph into No. 217 (Gold foil) and verify canvas paints lit pixels before settling.
    await page.evaluate(() => { location.hash = '#217'; });
    await expect(page.locator('.masthead')).toHaveAttribute('data-morphing', 'true');
    const lit = await page.locator('.wordmark-pixels').evaluate((canvas: HTMLCanvasElement) => {
      const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i]) count++;
      return count;
    });
    expect(lit).toBeGreaterThan(500);
    await settled(page);
    await expectMood(page, 217);
    await expect(page.locator('.wordmark')).toHaveClass(/wordmark-foil/);
    expect(errors).toEqual([]);
  });
});

test.describe('pointer and keyboard shuffle', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('repeated clicks and taps followed by Space leave no box around the wordmark', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await warmFonts(page);
    await settled(page);
    await page.evaluate(() => { Math.random = () => 0; });

    for (const input of ['mouse', 'touch']) {
      if (input === 'mouse') await name(page).click({ clickCount: 5, delay: 20 });
      else for (let i = 0; i < 5; i++) await name(page).tap();
      await expect(name(page)).not.toBeFocused();
      await expect(name(page)).toHaveCSS('outline-style', 'none');

      const before = page.url();
      await page.keyboard.press('Space');
      await expect(page).not.toHaveURL(before);
      await expect(name(page)).toHaveCSS('outline-style', 'none');
      await page.keyboard.press('Shift+Space');
      await expect(page).toHaveURL(before);
      await expect(name(page)).toHaveCSS('outline-style', 'none');
    }
  });
});

// Phones, held both ways, down to an iPhone SE with Safari's bars showing.
const phones = [
  [320, 460], [320, 568], [360, 640], [375, 553], [375, 667], [390, 664], [390, 844], [430, 932],
  [568, 276], [667, 331], [740, 300], [844, 346], [844, 390], [932, 430],
];

test.describe('phones', () => {
  test.use({ isMobile: true, hasTouch: true });

  for (const [width, height] of phones) {
    test(`${width}×${height} is one screen, like an app, in the widest faces and the foil`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await warmFonts(page);
      await settled(page);
      await expectMood(page, 1);
      await expectOneScreen(page);
      const layout = await readingLayout(page);
      // Unbounded and Monoton are the widest faces; foil adds its own box.
      for (const number of [4, 5, 217, 1]) {
        await page.evaluate((edition) => { location.hash = `#${edition}`; }, number);
        await expectMood(page, number);
        await expectOneScreen(page);
        expect(await readingLayout(page)).toEqual(layout);
      }
    });
  }

  test('taps never zoom and the page never bounces, while pinch zoom stays available', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    await settled(page);
    const viewport = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(viewport).toContain('width=device-width');
    expect(viewport).not.toMatch(/maximum-scale|user-scalable\s*=\s*(no|0)/);
    for (const selector of ['html', 'body']) {
      await expect(page.locator(selector)).toHaveCSS('touch-action', 'manipulation');
      await expect(page.locator(selector)).toHaveCSS('overscroll-behavior-y', 'none');
    }
    await expect(name(page)).toHaveCSS('touch-action', 'manipulation');
    await page.evaluate(() => { Math.random = () => 0; });
    await name(page).tap();
    await name(page).tap();
    await expectMood(page, 3);
    expect(await page.evaluate(() => visualViewport?.scale ?? 1)).toBe(1);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('on the smallest phone a failed copy still offers a full-size mail link on screen', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('Unavailable')) } });
    });
    await page.setViewportSize({ width: 320, height: 460 });
    await page.goto('/');
    await settled(page);
    await page.getByRole('button', { name: /Copy jake/ }).tap();
    const fallback = page.getByRole('link', { name: 'Open your email app instead' });
    await expect(fallback).toBeVisible();
    const box = (await fallback.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.y + box.height).toBeLessThanOrEqual(460);
    await expectOneScreen(page);
  });

  test('a screen too small to hold everything scrolls instead of cutting anything off', async ({ page }) => {
    // Page zoom and larger text shrink the space the same way.
    for (const [width, height] of [[320, 120], [220, 250]]) {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await settled(page);
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(height);
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      const email = (await page.locator('.homepage-email-button').boundingBox())!;
      expect(email.y + email.height).toBeLessThanOrEqual(height);
      const note = (await page.locator('.letterhead-note p').boundingBox())!;
      expect(note.y + note.height).toBeLessThanOrEqual(height);
    }
  });
});

test('contact copies, announces success, and leaves the letterhead in place', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await settled(page);
  const layout = await readingLayout(page);
  await page.getByRole('button', { name: 'Copy jake@jjhdigital.com to clipboard' }).click();
  await expect(page.getByRole('status', { name: 'Contact' })).toHaveText('Copied to clipboard');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('jake@jjhdigital.com');
  expect(await readingLayout(page)).toEqual(layout);
});

test('clipboard failure offers a 44px email link without moving the letterhead', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('Unavailable')) } });
  });
  await page.goto('/');
  await settled(page);
  const layout = await readingLayout(page);
  await page.getByRole('button', { name: /Copy jake/ }).click();
  const fallback = page.getByRole('link', { name: 'Open your email app instead' });
  await expect(fallback).toHaveAttribute('href', 'mailto:jake@jjhdigital.com');
  expect((await fallback.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await readingLayout(page)).toEqual(layout);
});

test('first visit is legible and contact works without JavaScript or loaded fonts', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 700 } });
  const page = await context.newPage();
  await page.route('**/*.woff2', (route) => route.abort());
  await page.goto('http://127.0.0.1:3100/');
  await expect(page.getByRole('heading', { name: 'JJH DIGITAL' })).toBeVisible();
  await expect(type(page)).toHaveText('JJH DIGITAL');
  await expect(type(page)).toHaveCSS('opacity', '1');
  await expect(page.locator('.colophon')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Send an email' })).toHaveAttribute('href', 'mailto:jake@jjhdigital.com');
  await expect(page.getByRole('link', { name: 'Models' })).toHaveAttribute('href', '/models');
  await expect(page.getByRole('link', { name: 'Papers' })).toHaveAttribute('href', '/papers');
  await expect(page.getByRole('button', { name: /Copy jake/ })).toHaveCount(0);
  await expect(die(page)).toBeHidden();
  await expectFits(page);
  await context.close();
});

test('if the app scripts never arrive, a shared edition still paints and the name still shows', async ({ page }) => {
  await page.route(/\/_next\/static\/chunks\/.*\.js$/, (route) => route.abort());
  await page.goto('/#147');
  expect(await paper(page)).toBe('#f3a18b');
  await expect(page.locator('html')).toHaveClass(/intro/);
  await expect(type(page)).toHaveCSS('opacity', '1', { timeout: 3000 });
});

test('a link opens its edition, and the address follows the mood', async ({ page }) => {
  await page.goto('/#147');
  await settled(page);
  await expectMood(page, 147);
  expect(await paper(page)).toBe('#f3a18b');
  await expect(type(page)).toHaveCSS('font-family', /Gloock/);

  await page.evaluate(() => { Math.random = () => 0; });
  await die(page).click();
  await expectMood(page, 148);

  await page.evaluate(() => { location.hash = '#217'; });
  await expectMood(page, 217);
  await expect(page.locator('.wordmark')).toHaveClass(/wordmark-foil/);
  await page.evaluate(() => { location.hash = '#1'; });
  await expectMood(page, 1);

  await page.goto('about:blank');
  await page.goto('/#999');
  await settled(page);
  await expectMood(page, 1);
});

for (const { start, width, height } of [
  { start: 1, width: 320, height: 812 },
  { start: 4, width: 320, height: 510 },
]) {
  test(`failed font from No. ${start} at ${width}×${height} keeps the complete current mood; another choice still works`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/fonts/work-sans-wordmark.woff2', (route) => route.abort());
    await page.goto(start === 1 ? '/' : `/#${start}`);
    await page.waitForFunction((needUnbounded) =>
      [...document.fonts].some((face) => face.family.replaceAll('"', '') === 'Gloock' && face.status === 'loaded') &&
      (!needUnbounded || [...document.fonts].some((face) => face.family.replaceAll('"', '') === 'Unbounded' && face.status === 'loaded')),
      start === 4,
    );
    await settled(page);
    await expectMood(page, start);
    const before = await type(page).evaluate((el) => getComputedStyle(el).fontFamily);
    const initialPaper = await paper(page);
    await dealNext(page, start, [start], [20]);
    await name(page).click();
    await expect(page.getByText('That mood did not load. Try again.', { exact: true })).toBeVisible();
    const errorBox = (await page.locator('.mood-error').boundingBox())!;
    const firstLine = (await page.locator('.wordmark-type > span').nth(0).boundingBox())!;
    const secondLine = (await page.locator('.wordmark-type > span').nth(1).boundingBox())!;
    const noteBox = (await readingLayout(page))[0]!;
    const controlBox = (await die(page).boundingBox())!;
    const emailBox = (await page.locator('.homepage-email-button').boundingBox())!;
    const overlaps = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
      a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
    expect(errorBox.x).toBeGreaterThanOrEqual(0);
    expect(errorBox.y).toBeGreaterThanOrEqual(0);
    expect(errorBox.x + errorBox.width).toBeLessThanOrEqual(width);
    expect(errorBox.y + errorBox.height).toBeLessThanOrEqual(height);
    expect(overlaps(errorBox, firstLine), 'error clear of JJH').toBe(false);
    expect(overlaps(errorBox, secondLine), 'error clear of DIGITAL').toBe(false);
    expect(overlaps(errorBox, noteBox), 'error clear of blurb').toBe(false);
    expect(overlaps(errorBox, controlBox), 'error clear of die').toBe(false);
    expect(overlaps(errorBox, emailBox), 'error clear of email').toBe(false);
    await expectOneScreen(page);
    await expect(type(page)).toHaveCSS('font-family', before);
    expect(await paper(page)).toBe(initialPaper);
    await expectMood(page, start);

    await dealNext(page, start, [start], [39]);
    await name(page).click();
    await expect(type(page)).toHaveCSS('font-family', /Gloock/);
    await expectMood(page, 39);
    await die(page).press('Shift+Space');
    expect(await paper(page)).toBe(initialPaper);
    await expectMood(page, start);
    await expectFits(page);
  });
}

test('a slow font never paints half a mood or overwrites a newer choice', async ({ page }) => {
  let releaseFont!: () => void;
  const gate = new Promise<void>((resolve) => { releaseFont = resolve; });
  await page.route('**/fonts/work-sans-wordmark.woff2', async (route) => { await gate; await route.continue(); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForFunction(() => [...document.fonts].some((face) => face.family === 'Gloock' && face.status === 'loaded'));
  await settled(page);
  const initialPaper = await paper(page);
  const originalType = await type(page).evaluate((el) => getComputedStyle(el).fontFamily);
  await dealNext(page, 1, [1], [20]);
  await name(page).click();
  await expect(name(page)).toHaveAttribute('aria-busy', 'true');
  expect(await paper(page)).toBe(initialPaper);
  await expect(type(page)).toHaveCSS('font-family', originalType);
  // The deck deals from the choice still in flight.
  await dealNext(page, 20, [1], [39]);
  await name(page).click();
  await expect(type(page)).toHaveCSS('font-family', /Gloock/);
  releaseFont();
  await warmFonts(page);
  await expect(type(page)).toHaveCSS('font-family', /Gloock/);
  expect(await paper(page)).toBe('#f1e6dc');
  await name(page).press('Shift+Space');
  await expect(type(page)).toHaveCSS('font-family', originalType);
});

test('Space shortcuts respect focus and reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await warmFonts(page);
  await settled(page);
  await page.evaluate(() => { Math.random = () => 0; });
  const initialPaper = await paper(page);
  await page.keyboard.press('Space');
  await expectMood(page, 2);
  await expect(type(page)).toHaveCSS('font-family', /Work Sans/);
  await expect(type(page)).toHaveCSS('transition-property', 'none');
  await expect(page.locator('.masthead')).not.toHaveAttribute('data-morphing');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.keyboard.press('Shift+Space');
  await expectMood(page, 1);
  expect(await paper(page)).toBe(initialPaper);

  await page.keyboard.press('Tab');
  await expect(name(page)).toBeFocused();
  await expect(name(page)).toHaveCSS('outline-style', 'solid');
  // No. 2 was already seen, so the deck deals No. 3.
  await name(page).press('Space');
  await expectMood(page, 3);
  await expect(name(page)).toBeFocused();
  await expect(name(page)).toHaveCSS('outline-style', 'solid');
  await name(page).press('Shift+Space');
  await expectMood(page, 1);
  await die(page).press('Space');
  await expectMood(page, 4);
  await expect(page.locator('.mood-die-glyph')).toHaveCSS('transform', 'none');
  expect(await page.locator('.masthead').evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
  await page.keyboard.down('Shift');
  await page.keyboard.down('Space');
  await page.keyboard.up('Shift');
  await page.keyboard.up('Space');
  await expectMood(page, 1);
  expect(await paper(page)).toBe(initialPaper);

  const copy = page.getByRole('button', { name: /Copy jake/ });
  await copy.focus();
  await copy.press('Space');
  await expectMood(page, 1);
  await page.setViewportSize({ width: 320, height: 400 });
  await page.evaluate(() => { (document.activeElement as HTMLElement).blur(); scrollTo(0, 0); });
  await page.keyboard.down('Space');
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await expectMood(page, 5);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('printing the page gives you letterhead', async ({ page }) => {
  await page.goto('/#23');
  await settled(page);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.letterhead-note')).toBeHidden();
  await expect(die(page)).toBeHidden();
  await expect(type(page)).toBeVisible();
  await expect(page.locator('.print-only')).toHaveText('JJH DIGITAL LLC · jake@jjhdigital.com · jjhdigital.com');
  await expect(page.locator('.letterhead-footer')).toBeVisible();
  await expect(page.locator('.colophon')).toHaveCount(0);
  // Blueprint's white ink would vanish on white paper, so it prints in blue.
  expect(await page.locator('html').evaluate((el) => getComputedStyle(el).getPropertyValue('--homepage-ink').trim()))
    .toBe('#1738cd');
  await page.emulateMedia({ media: 'screen' });
  await expect(page.locator('.print-only')).toBeHidden();
});

test('a missing page is a blank sheet with a way home', async ({ page }) => {
  const response = await page.goto('/no-such-page');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'This sheet is blank.' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to JJH DIGITAL' })).toHaveAttribute('href', '/');
});

test('production serves bundled fonts and leaves the lab private to development', async ({ request }) => {
  for (const path of ['/dashboard', '/sign-in', '/pricing', '/testPages', '/api/font-lab?family=Roboto&asset=css', '/api/font-lab?family=Work+Sans&asset=font']) {
    expect((await request.get(path)).status()).toBe(404);
  }
  expect((await request.get('/fonts/work-sans-wordmark.woff2')).status()).toBe(200);
  expect((await request.get('/robots.txt')).status()).toBe(200);
  expect((await request.get('/sitemap.xml')).status()).toBe(200);
  const social = await request.get('/opengraph-image');
  expect(social.status()).toBe(200);
  expect(social.headers()['content-type']).toContain('image/png');
});

test('blurb cannot be accidentally highlighted while interacting with the letterhead', async ({ page }) => {
  await page.goto('/');
  await settled(page);
  const note = page.locator('.letterhead-note p');
  await expect(note).toHaveCSS('user-select', 'none');

  // Rapid clicks on the wordmark and double-clicking/dragging the blurb leave no selection.
  await name(page).click({ clickCount: 4, delay: 40 });
  await note.dblclick();
  const box = (await note.boundingBox())!;
  await page.mouse.move(box.x + 8, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 8, box.y + box.height / 2);
  await page.mouse.up();
  expect(await page.evaluate(() => window.getSelection()?.toString() ?? '')).toBe('');
});

test.describe('Models and Papers studio buttons', () => {
  test('sit inline with email on desktop, decode on hover without layout shift, and navigate cleanly', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await settled(page);

    const models = page.getByRole('link', { name: 'Models' });
    const papers = page.getByRole('link', { name: 'Papers' });
    const email = page.getByRole('button', { name: /Copy jake/ });

    const [modelsBox, papersBox, emailBox] = await Promise.all([
      models.boundingBox(),
      papers.boundingBox(),
      email.boundingBox(),
    ]);
    expect(modelsBox!.height).toBeGreaterThanOrEqual(44);
    expect(papersBox!.height).toBeGreaterThanOrEqual(44);
    // Inline row on desktop: same top baseline, strictly ordered left to right.
    expect(Math.abs(modelsBox!.y - papersBox!.y)).toBeLessThanOrEqual(2);
    expect(Math.abs(papersBox!.y - emailBox!.y)).toBeLessThanOrEqual(2);
    expect(modelsBox!.x + modelsBox!.width).toBeLessThan(papersBox!.x);
    expect(papersBox!.x + papersBox!.width).toBeLessThan(emailBox!.x);

    // Hover triggers the decode pass while keeping exact pixel dimensions.
    const decodingSeen = page.evaluate(() => new Promise<boolean>((resolve) => {
      const link = document.querySelector('a[href="/models"]')!;
      const observer = new MutationObserver(() => {
        if (link.getAttribute('data-decoding') === 'true') {
          observer.disconnect();
          resolve(true);
        }
      });
      observer.observe(link, { attributes: true, attributeFilter: ['data-decoding'] });
      setTimeout(() => { observer.disconnect(); resolve(false); }, 1000);
    }));

    await models.hover();
    expect(await decodingSeen).toBe(true);
    const duringBox = (await models.boundingBox())!;
    expect(Math.abs(duringBox.width - modelsBox!.width)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(duringBox.height - modelsBox!.height)).toBeLessThanOrEqual(0.5);

    // Wait for decode to settle cleanly back to native text.
    await expect(models).not.toHaveAttribute('data-decoding', 'true');
    await expect(models).toHaveText('Models');

    // Click navigates immediately to /models, then /papers, then back to /.
    await models.click();
    await expect(page).toHaveURL(/\/models$/);
    await expect(page.getByRole('heading', { name: 'Models' })).toBeVisible();
    await page.getByRole('link', { name: 'Papers' }).click();
    await expect(page).toHaveURL(/\/papers$/);
    await expect(page.getByRole('heading', { name: 'Papers' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to JJH DIGITAL' }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  for (const [width, height] of [[402, 874], [390, 844], [320, 460]]) {
    test(`stacks Models, Papers, and Email in one column with the 3D die aligned bottom-right on Email at ${width}×${height}`, async ({ page, context }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await settled(page);

      const modelsBox = (await page.getByRole('link', { name: 'Models' }).boundingBox())!;
      const papersBox = (await page.getByRole('link', { name: 'Papers' }).boundingBox())!;
      const dieBox = (await die(page).boundingBox())!;
      const email = page.getByRole('button', { name: /Copy jake/ });
      const emailBox = (await email.boundingBox())!;

      // Models, Papers, and Email stack flush-left in one vertical column (M2).
      expect(emailBox.width).toBeGreaterThanOrEqual(44);
      expect(emailBox.height).toBeGreaterThanOrEqual(44);
      expect(Math.abs(modelsBox.x - papersBox.x)).toBeLessThanOrEqual(2);
      expect(Math.abs(papersBox.x - emailBox.x)).toBeLessThanOrEqual(2);
      expect(papersBox.y).toBeGreaterThanOrEqual(modelsBox.y + modelsBox.height);
      expect(emailBox.y).toBeGreaterThanOrEqual(papersBox.y + papersBox.height);
      // 3D die sits bottom-right aligned with the Email row.
      expect(Math.abs(emailBox.y - dieBox.y)).toBeLessThanOrEqual(2);
      expect(emailBox.x + emailBox.width).toBeLessThan(dieBox.x);
      await expectOneScreen(page);

      // Clicking Email reveals the full address and copies cleanly without colliding with the die or overflowing one screen.
      await email.click();
      await expect(email).toHaveAttribute('data-expanded', 'true');
      await expect(email).toHaveAttribute('data-copied', 'true');
      await expect(page.getByRole('status', { name: 'Contact' })).toHaveText('Copied to clipboard');
      const expandedEmailBox = (await email.boundingBox())!;
      expect(expandedEmailBox.x + expandedEmailBox.width).toBeLessThan(dieBox.x);
      await expectOneScreen(page);
    });
  }

  test('aligns Models, Papers, Email, and the 3D die on one row at 768×900 with click-reveal Email (zero hover jump, click expands & copies without shifting siblings)', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto('/');
    await settled(page);

    const models = page.getByRole('link', { name: 'Models' });
    const papers = page.getByRole('link', { name: 'Papers' });
    const email = page.getByRole('button', { name: /Copy jake/ });
    const dieBtn = die(page);

    await expect(email).toHaveAttribute('data-variant', 'click-reveal');

    const [m1, p1, e1, d1] = await Promise.all([
      models.boundingBox(),
      papers.boundingBox(),
      email.boundingBox(),
      dieBtn.boundingBox(),
    ]);
    expect(Math.abs(m1!.y - p1!.y)).toBeLessThanOrEqual(2);
    expect(Math.abs(p1!.y - e1!.y)).toBeLessThanOrEqual(2);
    expect(Math.abs(e1!.y - d1!.y)).toBeLessThanOrEqual(2);
    expect(e1!.x + e1!.width).toBeLessThan(d1!.x);

    // Hovering Email accents cleanly with zero width expansion or hover jump.
    await expect(email).not.toHaveAttribute('data-expanded', 'true');
    await email.hover();
    await page.waitForTimeout(200);
    await expect(email).not.toHaveAttribute('data-expanded', 'true');
    const eHover = (await email.boundingBox())!;
    expect(Math.abs(eHover.width - e1!.width)).toBeLessThanOrEqual(0.5);

    // Clicking Email copies and expands smoothly without shifting siblings.
    await email.click();
    await expect(email).toHaveAttribute('data-expanded', 'true');
    await expect(email).toHaveAttribute('data-copied', 'true');
    await expect(page.getByRole('status', { name: 'Contact' })).toHaveText('Copied to clipboard');
    await expect.poll(async () => (await email.boundingBox())!.width).toBeGreaterThan(e1!.width + 60);

    const [m2, p2, d2] = await Promise.all([models.boundingBox(), papers.boundingBox(), dieBtn.boundingBox()]);
    expect(Math.abs(m2!.x - m1!.x)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(p2!.x - p1!.x)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(d2!.x - d1!.x)).toBeLessThanOrEqual(0.5);
  });

  test('3D craps-table die has 6 cube faces, stays dead-center on hover, fires voxel corner corruption, and rolls all 6 bounces without repeating', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await warmFonts(page);
    await settled(page);

    await expect(die(page)).not.toHaveAttribute('title');
    await expect(page.locator('.die')).toHaveCSS('width', '36px');
    await expect(page.locator('.die')).toHaveCSS('height', '36px');
    await expect(page.locator('.die .die-face')).toHaveCount(6);
    await expect(page.locator('.die .die-shadow')).toHaveCount(1);
    await expect(page.locator('.die .die-voxel')).toHaveCount(8);
    await expect(page.locator('.die .die-ascii-back .die-ascii-char')).toHaveCount(3);
    await expect(page.locator('.die .die-ascii-front .die-ascii-char')).toHaveCount(3);
    await expect(page.locator('.die .die-ascii-back')).toHaveCSS('z-index', '0');
    await expect(page.locator('.die .die-stage')).toHaveCSS('z-index', '2');
    await expect(page.locator('.die .die-ascii-front')).toHaveCSS('z-index', '3');
    expect(await page.locator('.die').evaluate((el) => getComputedStyle(el).getPropertyValue('--die-stroke').trim())).toBe('2.5px');
    // Chromium floors fractional border widths to whole device pixels at dpr=1.
    const expectedBorder = await page.evaluate(() => `${Math.floor(2.5 * devicePixelRatio) / devicePixelRatio}px`);
    await expect(page.locator('.die .die-face-front')).toHaveCSS('border-top-width', expectedBorder);

    // Hovering .mood-die tilts the 3D cube around its true geometric center (z = -half)
    // so the cube stays centered within <= 1.5px of .mood-die on both X and Y.
    await die(page).hover();
    await page.waitForTimeout(320);
    const [dieBtnBox, cubeBox] = await Promise.all([
      die(page).boundingBox(),
      page.locator('.die-cube').boundingBox(),
    ]);
    const dieCenterX = dieBtnBox!.x + dieBtnBox!.width / 2;
    const dieCenterY = dieBtnBox!.y + dieBtnBox!.height / 2;
    const cubeCenterX = cubeBox!.x + cubeBox!.width / 2;
    const cubeCenterY = cubeBox!.y + cubeBox!.height / 2;
    expect(Math.abs(cubeCenterX - dieCenterX)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(cubeCenterY - dieCenterY)).toBeLessThanOrEqual(1.5);

    const bounces: string[] = [];
    const corners: string[] = [];
    await page.evaluate(() => { Math.random = () => 0; });
    for (let i = 0; i < 6; i++) {
      const prevBounce = bounces[bounces.length - 1] ?? null;
      const prevCorner = corners[corners.length - 1] ?? null;
      await die(page).click();
      await expect(page.locator('.die')).toHaveAttribute('data-roll', String(i + 1));
      await expect.poll(() => page.locator('.die').getAttribute('data-bounce')).not.toBe(prevBounce);
      await expect.poll(() => page.locator('.die').getAttribute('data-corrupt-corner')).not.toBe(prevCorner);
      const bounce = (await page.locator('.die').getAttribute('data-bounce'))!;
      const corner = (await page.locator('.die').getAttribute('data-corrupt-corner'))!;
      expect(bounce).toBeTruthy();
      expect(['tl', 'tr', 'br', 'bl']).toContain(corner);
      if (i === 0) {
        // Voxel + layered back/front ASCII corner bursts animate via WAAPI while rolling.
        const [voxelAnims, asciiBackAnims, asciiFrontAnims] = await Promise.all([
          page.locator('.die-voxels').evaluate((el) => el.getAnimations({ subtree: true }).length),
          page.locator('.die-ascii-back').evaluate((el) => el.getAnimations({ subtree: true }).length),
          page.locator('.die-ascii-front').evaluate((el) => el.getAnimations({ subtree: true }).length),
        ]);
        expect(voxelAnims).toBe(8);
        expect(asciiBackAnims).toBe(3);
        expect(asciiFrontAnims).toBe(3);
      }
      bounces.push(bounce);
      corners.push(corner);
      await page.waitForFunction(() => document.getAnimations().length === 0);
    }
    expect(new Set(bounces).size).toBe(6);
    expect(new Set(corners).size).toBe(4);
    await expectFits(page);
  });

  test('temporary preview lab renders all 6 bounces, stroke toggle, 3 placements, and 4 variations with noindex', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('/design-lab/home-layout');
    expect(response?.status()).toBe(200);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/i);
    await expect(page.getByRole('heading', { name: /3D Craps-Table Die/ })).toBeVisible();

    // Test stroke weight chips on both 36px 1x and 48px loupe dice.
    const die1x = page.locator('.lab-tester-die:not(.lab-tester-die-lg) .die');
    const die1xFace = die1x.locator('.die-face-front');
    const dieLoupeFace = page.locator('.lab-tester-die-lg .die-face-front');
    await expect(die1x).toHaveCSS('width', '36px');
    expect(await die1x.evaluate((el) => getComputedStyle(el).getPropertyValue('--die-stroke').trim())).toBe('2.5px');
    const defaultLoupeStroke = await dieLoupeFace.evaluate((el) => Number.parseFloat(getComputedStyle(el).borderTopWidth));

    await page.getByRole('button', { name: '1.5px', exact: true }).click();
    expect(await die1x.evaluate((el) => getComputedStyle(el).getPropertyValue('--die-stroke').trim())).toBe('1.5px');
    const thinLoupeStroke = await dieLoupeFace.evaluate((el) => Number.parseFloat(getComputedStyle(el).borderTopWidth));
    expect(thinLoupeStroke).toBeLessThan(defaultLoupeStroke);

    await page.getByRole('button', { name: '2px', exact: true }).click();
    expect(await die1x.evaluate((el) => getComputedStyle(el).getPropertyValue('--die-stroke').trim())).toBe('2px');

    await page.getByRole('button', { name: '3px', exact: true }).click();
    expect(await die1x.evaluate((el) => getComputedStyle(el).getPropertyValue('--die-stroke').trim())).toBe('3px');
    await expect(die1xFace).toHaveCSS('border-top-width', '3px');
    const boldLoupeStroke = await dieLoupeFace.evaluate((el) => Number.parseFloat(getComputedStyle(el).borderTopWidth));
    expect(boldLoupeStroke).toBeGreaterThan(defaultLoupeStroke);

    await page.getByRole('button', { name: '2.5px (Default)', exact: true }).click();
    expect(await die1x.evaluate((el) => getComputedStyle(el).getPropertyValue('--die-stroke').trim())).toBe('2.5px');

    // Test all 6 bounce trigger buttons.
    for (const label of ['1 · High Toss', '2 · Rail Carom', '3 · Low Skim', '4 · Corner Pitch', '5 · Corkscrew', '6 · Table Roll']) {
      await page.getByRole('button', { name: label }).click();
    }
    // Toggle die placements P1 -> P2 -> P3.
    for (const label of ['P2 · Note-Right', 'P3 · Sheet Corner', 'P1 · Action-Row Right']) {
      await page.getByRole('button', { name: label }).click();
    }
    // All 4 variations V1..V4 are present and V2 is marked live on /.
    for (const code of ['V1', 'V2', 'V3', 'V4']) {
      await expect(page.locator('.lab-variation-code', { hasText: code })).toBeVisible();
    }
    await expect(page.locator('.lab-variation-badge', { hasText: 'Selected · Live on /' })).toHaveCount(2);

    // Section 4 mobile single-column & die placement variations M1..M5 render cleanly.
    await expect(page.getByRole('heading', { name: /4\. Mobile Single-Column/ })).toBeVisible();
    for (const code of ['M1', 'M2', 'M3', 'M4', 'M5']) {
      await expect(page.locator('.lab-variation-code', { hasText: code })).toBeVisible();
    }
    await expect(page.locator('[data-mobile-variant="m1"] .mood-die')).toHaveCount(0);
    for (const id of ['m2', 'm3', 'm4', 'm5']) {
      await expect(page.locator(`[data-mobile-variant="${id}"] .mood-die`)).toHaveCount(1);
    }
    expect(errors).toEqual([]);
  });

  test('reduced motion disables button decode passes and transforms, and cancels an in-flight die roll live', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await warmFonts(page);
    await settled(page);

    // Start a live 3D die roll, then toggle reduced motion mid-flight: animations must cancel immediately.
    await die(page).click();
    await expect(page.locator('.die')).toHaveAttribute('data-rolling', 'true');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('.die')).not.toHaveAttribute('data-rolling', 'true');
    await page.waitForFunction(() => document.getAnimations().length === 0);

    const models = page.getByRole('link', { name: 'Models' });
    await models.hover();
    await expect(models).not.toHaveAttribute('data-decoding', 'true');
    await expect(models).toHaveCSS('transform', 'none');
  });

  test('pending clipboard write keeps collapsed Email label visible on touch', async ({ page }) => {
    await page.setViewportSize({ width: 402, height: 874 });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: () => new Promise<void>((resolve) => {
            (window as unknown as { __resolveCopy?: () => void }).__resolveCopy = resolve;
          }),
        },
      });
    });
    await page.goto('/');
    await settled(page);

    const email = page.getByRole('button', { name: /Copy jake/ });
    await email.click();
    // While clipboard promise is pending, the idle Email text must remain opacity 1 (never blanked).
    const shortTextOpacity = await email.locator('.email-label-short .studio-btn-text').evaluate(
      (el) => Number.parseFloat(getComputedStyle(el).opacity),
    );
    expect(shortTextOpacity).toBe(1);
    await page.evaluate(() => (window as unknown as { __resolveCopy?: () => void }).__resolveCopy?.());
    await expect(email).toHaveAttribute('data-copied', 'true');
    await expect(email).toHaveAttribute('data-expanded', 'true');
  });

  test('font error and clipboard fallback do not overlap at 568×276 landscape', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 276 });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error('denied')) },
      });
    });
    await page.route('**/*.woff2', (route) => route.abort());
    await page.goto('/');
    await settled(page);

    await page.getByRole('button', { name: /Copy jake/ }).click();
    await dealNext(page, 1, [1], [20]);
    await die(page).click();

    const fallback = page.getByRole('link', { name: 'Open your email app instead' });
    const moodErr = page.locator('.mood-error');
    await expect(fallback).toBeVisible();
    await expect(moodErr).toBeVisible();

    const [fbBox, errBox] = await Promise.all([fallback.boundingBox(), moodErr.boundingBox()]);
    const overlaps =
      fbBox!.x < errBox!.x + errBox!.width &&
      fbBox!.x + fbBox!.width > errBox!.x &&
      fbBox!.y < errBox!.y + errBox!.height &&
      fbBox!.y + fbBox!.height > errBox!.y;
    expect(overlaps).toBe(false);
  });

  test('V1 Inline Reveal phone specimen stays stable under desktop hover at 402px, 390px, and 320px and copies on click', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/design-lab/home-layout');

    const widthGroup = page.getByRole('group', { name: 'Phone frame width', exact: true });
    const v1Card = page.locator('.lab-variation-card').first();
    const phoneFrame = v1Card.locator('.lab-phone-frame');
    const emailBtn = phoneFrame.locator('.homepage-email-button');
    const dieBtn = phoneFrame.locator('.mood-die');

    for (const width of [402, 390, 320]) {
      await widthGroup.getByRole('button', { name: `${width}px`, exact: true }).click();
      await page.mouse.move(10, 10);
      await emailBtn.scrollIntoViewIfNeeded();
      await expect(emailBtn).not.toHaveAttribute('data-expanded', 'true');
      await page.waitForFunction(() => document.getAnimations().length === 0);

      const beforeBox = (await emailBtn.boundingBox())!;
      const leavesPromise = emailBtn.evaluate((el) => new Promise<number>((resolve) => {
        let leaves = 0;
        const onLeave = () => { leaves += 1; };
        el.addEventListener('pointerleave', onLeave);
        setTimeout(() => {
          el.removeEventListener('pointerleave', onLeave);
          resolve(leaves);
        }, 260);
      }));

      await page.mouse.move(beforeBox.x + beforeBox.width / 2, beforeBox.y + beforeBox.height / 2);
      await page.waitForTimeout(220);
      await expect(emailBtn).toHaveAttribute('data-expanded', 'true');
      expect(await leavesPromise).toBe(0);

      const [expandedBox, dieBox, frameBox] = await Promise.all([
        emailBtn.boundingBox(),
        dieBtn.boundingBox(),
        phoneFrame.boundingBox(),
      ]);
      expect(Math.abs(expandedBox!.x - beforeBox.x)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(expandedBox!.y - beforeBox.y)).toBeLessThanOrEqual(0.5);
      expect(expandedBox!.width).toBeGreaterThan(beforeBox.width + 60);
      expect(expandedBox!.x + expandedBox!.width).toBeLessThanOrEqual(frameBox!.x + frameBox!.width);
      const overlapsDie =
        expandedBox!.x < dieBox!.x + dieBox!.width &&
        expandedBox!.x + expandedBox!.width > dieBox!.x &&
        expandedBox!.y < dieBox!.y + dieBox!.height &&
        expandedBox!.y + expandedBox!.height > dieBox!.y;
      expect(overlapsDie).toBe(false);

      // Clicking at the stationary pointer position copies reliably.
      if (width === 402) {
        await page.mouse.click(beforeBox.x + beforeBox.width / 2, beforeBox.y + beforeBox.height / 2);
        await expect(emailBtn).toHaveAttribute('data-copied', 'true');
        await expect(phoneFrame.getByRole('status', { name: 'Contact' })).toHaveText('Copied to clipboard');
      }
    }
  });

  test('V2 click-to-reveal Email collapses monotonically with underline locked to right edge (zero snap-back)', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await settled(page);

    const emailBtn = page.getByRole('button', { name: /Copy jake/ });
    const restWidth = (await emailBtn.boundingBox())!.width;

    await emailBtn.click();
    await page.mouse.move(10, 10);
    await expect(emailBtn).toHaveAttribute('data-expanded', 'true');
    await expect(emailBtn).toHaveAttribute('data-copied', 'true');
    await expect.poll(async () => (await emailBtn.boundingBox())!.width).toBeGreaterThan(restWidth + 60);
    const fullWidth = (await emailBtn.boundingBox())!.width;

    // Wait until just before the 2400ms collapse timer fires, then record every rAF frame.
    await page.waitForTimeout(1900);
    const samples = await emailBtn.evaluate((btn) => new Promise<{
      t: number;
      btnW: number;
      ruleR: number;
      inkR: number;
      inkOp: number;
    }[]>((resolve) => {
      const rule = btn.querySelector('.studio-btn-rule')!;
      const ink = btn.querySelector('.studio-btn-rule-ink')!;
      const out: { t: number; btnW: number; ruleR: number; inkR: number; inkOp: number }[] = [];
      let collapseStart: number | null = null;
      const started = performance.now();

      const tick = () => {
        const now = performance.now();
        if (collapseStart === null && !btn.hasAttribute('data-expanded')) {
          collapseStart = now;
        }
        if (collapseStart !== null) {
          const bR = btn.getBoundingClientRect();
          const rR = rule.getBoundingClientRect();
          const iR = ink.getBoundingClientRect();
          const inkOp = Number.parseFloat(getComputedStyle(ink).opacity);
          out.push({
            t: Math.round(now - collapseStart),
            btnW: Number(bR.width.toFixed(1)),
            ruleR: Number(rR.right.toFixed(1)),
            inkR: Number(iR.right.toFixed(1)),
            inkOp: Number(inkOp.toFixed(3)),
          });
          if (now - collapseStart >= 460) {
            resolve(out);
            return;
          }
        }
        if (now - started >= 1500) {
          resolve(out);
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }));

    expect(samples.length).toBeGreaterThanOrEqual(10);

    // Width must decrease monotonically (tolerance 0.5px for subpixel rounding).
    for (let i = 1; i < samples.length; i++) {
      expect(samples[i].btnW).toBeLessThanOrEqual(samples[i - 1].btnW + 0.5);
    }

    // At least 6 distinct intermediate widths strictly between restWidth and fullWidth (never a 1-frame snap!).
    const intermediateWidths = new Set(
      samples
        .map((s) => Math.round(s.btnW))
        .filter((w) => w > restWidth + 2 && w < fullWidth - 2),
    );
    expect(intermediateWidths.size).toBeGreaterThanOrEqual(6);

    // Accent underline's visible right edge stays locked to the base rule right edge within <= 2px.
    const visibleInkFrames = samples.filter((s) => s.inkOp > 0.01);
    expect(visibleInkFrames.length).toBeGreaterThanOrEqual(4);
    for (const frame of visibleInkFrames) {
      expect(Math.abs(frame.inkR - frame.ruleR)).toBeLessThanOrEqual(2);
    }

    // Final width settles cleanly back to restWidth with zero active animations.
    expect(Math.abs(samples[samples.length - 1].btnW - restWidth)).toBeLessThanOrEqual(1);
    await page.waitForFunction(() => document.getAnimations().length === 0);
  });
});
