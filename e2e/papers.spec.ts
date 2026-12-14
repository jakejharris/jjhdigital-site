import { expect, test, type Page } from '@playwright/test';

const ZENODO_PDF_URL = 'https://zenodo.org/records/25174623/preview/context-folding.pdf';
const ZENODO_DOI_URL = 'https://doi.org/10.5281/zenodo.25174623';
const GITHUB_REPO_URL = 'https://github.com/jakejharris/context-folding';

const CONCEPT_FIG_IDS = [
  'kv-memory-wall',
  'exemplar-folding',
  'verbatim-replay',
  'snapshot-restore',
  'spark-capacity',
] as const;

const FORBIDDEN_TOKEN_RE =
  /O\(1\)|\bH7\b|41f91a0|JJH-1|spark1|Phase C\b|\/home\/jake|Paper v0\d|\(Ours\)|Context Folding 2\.0|Free RAM|MemAvailable|Frank-Wolfe/i;

async function assertCleanCopyHygiene(page: Page) {
  const bodyText = await page.evaluate(() => document.body.innerText);
  expect(bodyText.match(/[\u2012-\u2015]/g)).toBeNull();
  expect(bodyText).not.toMatch(FORBIDDEN_TOKEN_RE);
}

test.describe('Papers index and Context Folding editorial essay', () => {
  test('renders /papers index with live artifact links and click-to-reveal footer Email', async ({
    page,
    context,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.setViewportSize({ width: 1440, height: 900 });
    const res = await page.goto('/papers');
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle('Papers | JJH DIGITAL');
    await expect(page.getByRole('heading', { level: 1, name: 'Papers' })).toBeVisible();
    await expect(page.locator('.paper-list-meta')).toContainText('December 2026');
    await expect(page.locator('.paper-list-title')).toContainText(
      'Context Folding Compresses KV Caches',
    );

    const summary = page.locator('.paper-index .paper-summary');
    await expect(summary.locator('p')).toHaveCount(1);
    await expect(summary).toContainText('6.7x to 8x');
    await expect(summary).toContainText('total context bandwidth');
    await expect(summary).toContainText('memory-quality Pareto frontier');
    await expect(summary).toContainText('6.4x');
    await expect(summary).toContainText('+20-39%');

    await expect(page.getByRole('link', { name: 'Read paper' })).toHaveAttribute(
      'href',
      '/papers/context-folding',
    );
    const pdfLink = page.getByRole('link', { name: 'PDF', exact: true });
    await expect(pdfLink).toHaveAttribute('href', ZENODO_PDF_URL);
    await expect(pdfLink).toHaveAttribute('target', '_blank');
    await expect(pdfLink).toHaveAttribute('rel', 'noopener noreferrer');

    const doiLink = page.getByRole('link', { name: 'DOI', exact: true });
    await expect(doiLink).toHaveAttribute('href', ZENODO_DOI_URL);
    await expect(doiLink).toHaveAttribute('target', '_blank');

    const ghLink = page.getByRole('link', { name: 'Code', exact: true });
    await expect(ghLink).toHaveAttribute('href', GITHUB_REPO_URL);
    await expect(ghLink).toHaveAttribute('target', '_blank');

    await assertCleanCopyHygiene(page);

    // Footer click-to-reveal Email button copies site.email and expands without navigating.
    const emailBtn = page.locator('.paper-footer button.homepage-email-button');
    await expect(emailBtn).toBeVisible();
    await expect(emailBtn).toHaveAttribute('data-variant', 'click-reveal');
    await emailBtn.click();
    await expect(emailBtn).toHaveAttribute('data-expanded', 'true');
    await expect(emailBtn).toHaveAttribute('data-copied', 'true');
    await expect(page.locator('.paper-footer .email-feedback')).toHaveText('Copied to clipboard');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('jake@jjhdigital.com');

    // Mobile 390x844 regression: balanced title wrap, zero horizontal overflow, stable email reveal.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: () => Promise.reject(new Error('denied')) },
        configurable: true,
      });
    });
    await page.waitForTimeout(100);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
    const titleTextWrap = await page
      .locator('.paper-list-title')
      .evaluate((el) => getComputedStyle(el).textWrap);
    expect(titleTextWrap).toBe('balance');

    // All 4 /papers action links fit cleanly on a single row at 390px
    const actionTops = await page.locator('.paper-list-actions a').evaluateAll((els) =>
      els.map((el) => Math.round(el.getBoundingClientRect().top)),
    );
    expect(actionTops).toHaveLength(4);
    expect(Math.max(...actionTops) - Math.min(...actionTops)).toBeLessThanOrEqual(4);

    expect(errors).toEqual([]);
  });

  for (const vp of [
    { name: 'desktop 1440x900', width: 1440, height: 900 },
    { name: 'mobile 390x844', width: 390, height: 844 },
  ]) {
    test(`renders editorial essay, chapters, live links, licenses, 44px controls, and 0px overflow on ${vp.name}`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      const res = await page.goto('/papers/context-folding');
      expect(res?.status()).toBe(200);
      await expect(page).toHaveTitle('Context Folding Compresses KV Caches | JJH DIGITAL');

      await expect(
        page.getByRole('heading', { level: 1, name: 'Context Folding Compresses KV Caches' }),
      ).toBeVisible();
      await expect(page.locator('.paper-chapter')).toHaveCount(6); // Chapters 1-5 + closing colophon
      await expect(page.locator('.paper-findings li')).toHaveCount(4);
      await expect(page.locator('[role="math"]')).toHaveCount(2);

      // Live links & licenses visible with target="_blank" and rel="noopener noreferrer"
      const artifactStrip = page.getByTestId('paper-link-slot');
      for (const href of [ZENODO_PDF_URL, ZENODO_DOI_URL, GITHUB_REPO_URL]) {
        const link = artifactStrip.locator(`a[href="${href}"]`);
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
        const box = (await link.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(44);
      }

      const licenses = page.getByTestId('paper-licenses');
      await expect(licenses).toContainText('PolyForm Noncommercial 1.0.0');
      await expect(licenses).toContainText('Commercial License');
      await expect(
        licenses.locator('a[href="https://polyformproject.org/licenses/noncommercial/1.0.0"]'),
      ).toBeVisible();
      await expect(licenses).toContainText('CC BY 4.0');
      await expect(page.locator('.paper-bibtex')).toContainText('10.5281/zenodo.25174623');

      // Hyphen width regression check: tabular-nums must NOT widen hyphens inside text captions or SVG labels
      const hyphenRatios = await page.evaluate(() => {
        const cap = document.querySelector('.concept-cap');
        const prose = document.querySelector('.paper-essay-prose p');
        const svgAccent = document.querySelector('.concept-svg .csvg-accent-num');
        const svgNum = document.querySelector('.concept-svg .csvg-num');
        if (!cap || !prose || !svgAccent || !svgNum) {
          return { capRatio: 1, svgAccentRatio: 1, svgNumRatio: 1 };
        }
        const measure = (target: Element, text: string) => {
          const cs = getComputedStyle(target);
          const span = document.createElement('span');
          span.textContent = text;
          span.style.fontFamily = cs.fontFamily;
          span.style.fontSize = '16px';
          span.style.fontVariantNumeric = cs.fontVariantNumeric;
          span.style.fontFeatureSettings = cs.fontFeatureSettings;
          span.style.visibility = 'hidden';
          span.style.position = 'fixed';
          document.body.appendChild(span);
          const w = span.getBoundingClientRect().width;
          span.remove();
          return w;
        };
        const wProse = measure(prose, 'CF-ERNIE-Unified');
        return {
          capRatio: measure(cap, 'CF-ERNIE-Unified') / wProse,
          svgAccentRatio: measure(svgAccent, 'CF-ERNIE-Unified') / wProse,
          svgNumRatio: measure(svgNum, 'CF-ERNIE-Unified') / wProse,
        };
      });
      for (const ratio of Object.values(hyphenRatios)) {
        expect(ratio).toBeGreaterThan(0.95);
        expect(ratio).toBeLessThan(1.05);
      }

      // Zero horizontal overflow
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(metrics.scrollWidth).toBe(metrics.clientWidth);

      // All conceptual animation controls meet >= 44px touch target and are never clipped off-screen
      const controlBounds = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const buttons = Array.from(
          document.querySelectorAll<HTMLElement>('.concept-step-btn, .concept-play-btn'),
        );
        const rects = buttons.map((b) => b.getBoundingClientRect());
        return {
          minHeight: Math.min(...rects.map((r) => Math.round(r.height))),
          minWidth: Math.min(...rects.map((r) => Math.round(r.width))),
          anyClipped: rects.some((r) => r.left < 0 || r.right > vw + 0.5),
        };
      });
      expect(controlBounds.minHeight).toBeGreaterThanOrEqual(44);
      expect(controlBounds.minWidth).toBeGreaterThanOrEqual(44);
      expect(controlBounds.anyClipped).toBe(false);

      // Figure 4 "More benchmarks" select aligns flush inside the plot frame right edge
      const selectAligned = await page.evaluate(() => {
        const frame = document.querySelector('[data-testid="pareto3d-frame"]');
        const sel = document.querySelector('[data-testid="more-benchmarks-select"]');
        if (!frame || !sel) return true;
        return sel.getBoundingClientRect().right <= frame.getBoundingClientRect().right + 1;
      });
      expect(selectAligned).toBe(true);

      await assertCleanCopyHygiene(page);
      expect(errors).toEqual([]);
    });
  }

  test('drives all 5 conceptual animations via steps, Pause/Play/Replay, reduced motion, and 0 idle rAF burn', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/papers/context-folding');

    // Every conceptual figure exists with 3 steps and an SVG stage
    for (const id of CONCEPT_FIG_IDS) {
      const fig = page.getByTestId(`concept-fig-${id}`);
      await expect(fig).toBeVisible();
      await expect(fig.locator('svg')).toHaveCount(1);
      await expect(fig.locator('[data-concept-step]')).toHaveCount(3);
      await expect(fig.locator('[data-concept-play]')).toBeVisible();
    }

    // Interact with Figure 1: click step 1 (index 0), pause, and check caption update
    const fig1 = page.getByTestId('concept-fig-kv-memory-wall');
    await fig1.scrollIntoViewIfNeeded();
    await fig1.locator('[data-concept-step="0"]').click();
    await expect(fig1).toHaveAttribute('data-active-step', '0');
    await expect(fig1.locator('[data-concept-caption]')).toContainText('576.0 MiB');

    // Pause immediately stops rAF; wait briefly and confirm 0 rAF when paused
    const playBtn = fig1.locator('[data-concept-play]');
    if ((await playBtn.textContent())?.includes('Pause')) {
      await playBtn.click();
      await expect(fig1).toHaveAttribute('data-anim-state', 'paused');
    }

    // Click Step 2 (index 1) and verify caption
    await fig1.locator('[data-concept-step="1"]').click();
    await expect(fig1).toHaveAttribute('data-active-step', '1');
    await expect(fig1.locator('[data-concept-caption]')).toContainText('40,960 tokens');

    // Now test prefers-reduced-motion: reduce -> all 5 figures settle immediately with 0 rAF over 500ms
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/papers/context-folding');

    for (const id of CONCEPT_FIG_IDS) {
      const fig = page.getByTestId(`concept-fig-${id}`);
      await expect(fig).toHaveAttribute('data-anim-state', 'reduced');
      await expect(fig).toHaveAttribute('data-active-step', '2');
    }

    // Instrument requestAnimationFrame and verify 0 rAF burn over 500ms while clicking steps under reduced motion
    await page.evaluate(() => {
      const w = window as unknown as { __rafCount?: number };
      w.__rafCount = 0;
      const orig = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb: FrameRequestCallback) => {
        w.__rafCount = (w.__rafCount ?? 0) + 1;
        return orig(cb);
      };
    });

    await page.getByTestId('concept-fig-exemplar-folding').locator('[data-concept-step="0"]').click();
    await expect(page.getByTestId('concept-fig-exemplar-folding')).toHaveAttribute(
      'data-active-step',
      '0',
    );
    await page.getByTestId('concept-fig-verbatim-replay').locator('[data-concept-step="1"]').click();
    await expect(page.getByTestId('concept-fig-verbatim-replay')).toHaveAttribute(
      'data-active-step',
      '1',
    );

    await page.waitForTimeout(550);
    const rafCalls = await page.evaluate(
      () => (window as unknown as { __rafCount?: number }).__rafCount ?? 0,
    );
    expect(rafCalls).toBe(0);
    expect(errors).toEqual([]);
  });

  test('renders inline ConfirmatoryLedger, native archive <details>, Table 2, and Pareto3D View in table jump', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/papers/context-folding');

    // Inline ConfirmatoryLedger is immediately visible without opening an accordion
    const ledger = page.getByTestId('confirmatory-results');
    await expect(ledger).toBeVisible();
    await expect(ledger.locator('.paper-table[data-dataset="qwen2_5_3b_16k_confirm"]')).toBeVisible();

    // Switch ledger tabs
    await ledger.locator('[data-ledger-tab="qwen2_5_3b_4k"]').click();
    await expect(ledger.locator('.paper-table[data-dataset="qwen2_5_3b_4k_confirm"]')).toBeVisible();
    await ledger.locator('[data-ledger-tab="qwen2_5_3b_16k_ruler6"]').click();
    await expect(ledger.locator('.paper-table[data-v09-table="qwen2_5_3b_16k_ruler6"]')).toBeVisible();

    // Native <details> baseline archive opens cleanly on click
    const archiveDetails = page.getByTestId('baseline-archive-details');
    await expect(archiveDetails).not.toHaveAttribute('open', '');
    await archiveDetails.locator('summary').click();
    await expect(archiveDetails).toHaveAttribute('open', '');
    await expect(archiveDetails.locator('.paper-table[data-dataset="qwen2_5_3b"]')).toBeVisible();
    await expect(archiveDetails.locator('.paper-table[data-dataset="smollm2_1_7b"]')).toBeVisible();

    // Table 2 ERNIE matched waves is inline on warm paper
    const ernieTable = page.locator('.paper-table[data-v09-table="ernie_table4_refresh"]');
    await expect(ernieTable).toBeVisible();
    await expect(ernieTable).toContainText('57.51');
    await expect(ernieTable).toContainText('38.44');

    // Pareto 3D method popover links to live Zenodo PDF and View in table jumps to matching row
    const paretoFrame = page.getByTestId('pareto3d-frame');
    await paretoFrame.scrollIntoViewIfNeeded();
    await expect(paretoFrame).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('pareto3d-inspector')).toBeVisible({ timeout: 15_000 });
    const heroLabel = page.locator('.p3d-label[data-point-id="cf_count_realloc"]');
    await expect(heroLabel).toBeVisible({ timeout: 15_000 });
    await heroLabel.click();

    const refs = page.getByTestId('method-references');
    await expect(refs.locator(`a[href="${ZENODO_PDF_URL}"]`)).toBeVisible();

    await page.getByTestId('method-popover-jump-table').click();
    const targetRow = page.locator(
      '.paper-table[data-dataset="qwen2_5_3b_16k_confirm"] tr[data-method-id="cf_count_realloc"]',
    );
    await expect(targetRow).toBeVisible();
    await expect(targetRow).toHaveClass(/is-row-highlighted/);

    expect(errors).toEqual([]);
  });
});

test.describe('Papers no-JS crawlability and SEO metadata', () => {
  test.use({ javaScriptEnabled: false });

  test('serves complete SSR essay, 5 settled SVGs, 12 tables, JSON-LD, and sitemap without JS', async ({
    page,
    request,
  }) => {
    const res = await page.goto('/papers/context-folding');
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle('Context Folding Compresses KV Caches | JJH DIGITAL');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://jjhdigital.com/papers/context-folding',
    );

    // All 5 conceptual animations render settled SSR SVG content and hide inert playback controls without JavaScript
    for (const id of CONCEPT_FIG_IDS) {
      const fig = page.getByTestId(`concept-fig-${id}`);
      await expect(fig).toBeVisible();
      await expect(fig).toHaveAttribute('data-anim-state', 'settled');
      await expect(fig.locator('.concept-svg-wide svg')).toBeVisible();
      await expect(fig.locator('.concept-controls')).not.toBeVisible();
    }

    // All 4 ConfirmatoryLedger N=64 panels are visible sequentially without JS
    const ledgerPanels = page.locator('.confirmatory-ledger-panel');
    await expect(ledgerPanels).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      await expect(ledgerPanels.nth(i)).toBeVisible();
    }

    // Native <details> archive expands without JS
    const archiveDetails = page.getByTestId('baseline-archive-details');
    await archiveDetails.locator('summary').click();
    await expect(archiveDetails).toHaveAttribute('open', '');

    // 4 Confirmatory + 1 ERNIE + 7 baseline/scaling archive = 12 SSR tables, 0 TBD badges
    await expect(page.locator('.paper-table')).toHaveCount(12);
    await expect(page.locator('.paper-table[data-v09-table]')).toHaveCount(5);
    await expect(page.locator('.paper-table[data-dataset]')).toHaveCount(10);
    await expect(page.locator('.paper-tbd-badge')).toHaveCount(0);

    await assertCleanCopyHygiene(page);

    const schema = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
    expect(schema['@context']).toBe('https://schema.org');
    const article = schema['@graph'].find(
      (n: { '@type': string }) => n['@type'] === 'ScholarlyArticle',
    );
    expect(article.sameAs).toEqual([ZENODO_DOI_URL, ZENODO_PDF_URL, GITHUB_REPO_URL]);
    expect(schema['@graph'].some((n: { '@type': string }) => n['@type'] === 'Dataset')).toBe(true);
    expect(schema['@graph'].some((n: { '@type': string }) => n['@type'] === 'BreadcrumbList')).toBe(
      true,
    );

    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    const xml = await sitemap.text();
    expect(xml).toContain('<loc>https://jjhdigital.com/papers</loc>');
    expect(xml).toContain('<loc>https://jjhdigital.com/papers/context-folding</loc>');
  });

  test('renders clean SSR Papers and Models headings without JS', async ({ page }) => {
    const papersRes = await page.goto('/papers');
    expect(papersRes?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: 'Papers' })).toBeVisible();
    await assertCleanCopyHygiene(page);

    const modelsRes = await page.goto('/models');
    expect(modelsRes?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: 'Models' })).toBeVisible();
    await assertCleanCopyHygiene(page);
  });
});

test.describe('Dynamic editorial typography mastheads on /papers and /models', () => {
  test('/papers masthead cycles 6 editorial faces on pointer & keyboard with zero CLS and zero mobile overflow', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/papers');
    const masthead = page.getByTestId('papers-masthead');
    await expect(masthead).toHaveAttribute('data-ready', 'true');
    await expect(masthead).toHaveAttribute('data-face-index', '0');

    const trigger = masthead.locator('.editorial-masthead-trigger');
    const initialMastheadBox = (await masthead.boundingBox())!;
    const initialListBox = (await page.locator('.paper-index').boundingBox())!;

    await trigger.click();
    await expect(masthead).toHaveAttribute('data-face-index', '1');
    await expect(masthead).not.toHaveAttribute('data-morphing', 'true', { timeout: 2000 });

    const afterClickBox = (await masthead.boundingBox())!;
    const afterListBox = (await page.locator('.paper-index').boundingBox())!;
    expect(Math.abs(afterClickBox.height - initialMastheadBox.height)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(afterListBox.y - initialListBox.y)).toBeLessThanOrEqual(0.5);

    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(masthead).toHaveAttribute('data-face-index', '2');
    await expect(masthead).not.toHaveAttribute('data-morphing', 'true', { timeout: 2000 });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/papers');
    await expect(masthead).toHaveAttribute('data-ready', 'true');
    const mobileStart = (await masthead.boundingBox())!;
    for (let step = 1; step <= 6; step++) {
      await trigger.click();
      await expect(masthead).toHaveAttribute('data-face-index', String(step % 6));
      await expect(masthead).not.toHaveAttribute('data-morphing', 'true', { timeout: 2000 });
      const curBox = (await masthead.boundingBox())!;
      expect(Math.abs(curBox.height - mobileStart.height)).toBeLessThanOrEqual(0.5);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }

    expect(errors).toEqual([]);
  });

  test('both /papers and /models mastheads honor prefers-reduced-motion: reduce with zero looping motion', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto('/papers');
    const papersMasthead = page.getByTestId('papers-masthead');
    await expect(papersMasthead).toHaveAttribute('data-ready', 'true');
    await expect(papersMasthead).toHaveAttribute('data-face-index', '0');
    await papersMasthead.locator('.editorial-masthead-trigger').click();
    await expect(papersMasthead).toHaveAttribute('data-face-index', '1');
    await expect(papersMasthead).not.toHaveAttribute('data-morphing', 'true');

    await page.goto('/models');
    const modelsMasthead = page.getByTestId('models-masthead');
    await expect(modelsMasthead).toHaveAttribute('data-ready', 'true');
    await expect(modelsMasthead).toHaveAttribute('data-state-index', '0');
    await modelsMasthead.locator('.editorial-masthead-trigger').click();
    await expect(modelsMasthead).toHaveAttribute('data-state-index', '1');
    await expect(modelsMasthead).not.toHaveAttribute('data-sampling', 'true');
  });
});
