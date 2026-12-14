import { expect, test, type Page } from '@playwright/test';

const UNICODE_DASH_RE = /[\u2012-\u2015]/;

async function installRafCounter(page: Page) {
  await page.addInitScript(() => {
    const win = window as Window & { __rafCount?: number };
    win.__rafCount = 0;
    const orig = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb: FrameRequestCallback) => {
      win.__rafCount = (win.__rafCount ?? 0) + 1;
      return orig(cb);
    };
  });
}

async function measureRafDelta(page: Page, windowMs = 500): Promise<number> {
  const before = await page.evaluate(
    () => (window as Window & { __rafCount?: number }).__rafCount ?? 0,
  );
  await page.waitForTimeout(windowMs);
  const after = await page.evaluate(
    () => (window as Window & { __rafCount?: number }).__rafCount ?? 0,
  );
  return after - before;
}

async function assertZeroClippingAndOverflow(page: Page) {
  const result = await page.evaluate(() => {
    const frame = document.querySelector('[data-testid="pareto3d-frame"]');
    if (!frame) {
      return {
        clipped: ['missing pareto3d-frame'],
        collisions: [] as string[],
        visibleCount: 0,
        horizontalOverflow: false,
        scrollWidth: 0,
        clientWidth: 0,
      };
    }

    const fRect = frame.getBoundingClientRect();
    const els = Array.from(
      frame.querySelectorAll('.p3d-label, .p3d-axis-title, .p3d-axis-tick'),
    );
    const clipped: string[] = [];
    let visibleCount = 0;

    for (const el of els) {
      const st = getComputedStyle(el);
      if (st.display === 'none' || Number(st.opacity) < 0.1) continue;
      visibleCount += 1;
      const r = el.getBoundingClientRect();
      if (
        r.left < fRect.left - 1 ||
        r.right > fRect.right + 1 ||
        r.top < fRect.top - 1 ||
        r.bottom > fRect.bottom + 1
      ) {
        clipped.push(
          `${el.className}("${el.textContent?.trim()}"): [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}] vs [${Math.round(fRect.left)},${Math.round(fRect.top)},${Math.round(fRect.right)},${Math.round(fRect.bottom)}]`,
        );
      }
    }

    const overlaps = (
      a: { left: number; top: number; right: number; bottom: number },
      b: { left: number; top: number; right: number; bottom: number },
      tol = 0.5,
    ) =>
      a.left < b.right - tol &&
      a.right > b.left + tol &&
      a.top < b.bottom - tol &&
      a.bottom > b.top + tol;

    const getVisibleRects = (sel: string) =>
      Array.from(frame.querySelectorAll(sel))
        .filter((el) => {
          const st = getComputedStyle(el);
          return st.display !== 'none' && Number(st.opacity) >= 0.1;
        })
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            text: el.textContent?.trim() || '',
            left: r.left,
            top: r.top,
            right: r.right,
            bottom: r.bottom,
          };
        });

    const labels = getVisibleRects('.p3d-label');
    const titles = getVisibleRects('.p3d-axis-title');
    const ticks = getVisibleRects('.p3d-axis-tick');
    const collisions: string[] = [];

    for (const l of labels) {
      for (const t of titles) {
        if (overlaps(l, t)) collisions.push(`label("${l.text}") <-> title("${t.text}")`);
      }
    }
    for (let i = 0; i < labels.length; i++) {
      for (let j = i + 1; j < labels.length; j++) {
        if (overlaps(labels[i], labels[j])) {
          collisions.push(`label("${labels[i].text}") <-> label("${labels[j].text}")`);
        }
      }
    }
    for (let i = 0; i < ticks.length; i++) {
      for (let j = i + 1; j < ticks.length; j++) {
        if (overlaps(ticks[i], ticks[j])) {
          collisions.push(`tick("${ticks[i].text}") <-> tick("${ticks[j].text}")`);
        }
      }
      for (const t of titles) {
        if (overlaps(ticks[i], t)) {
          collisions.push(`tick("${ticks[i].text}") <-> title("${t.text}")`);
        }
      }
    }

    const scrollWidth = document.documentElement.scrollWidth;
    const clientWidth = document.documentElement.clientWidth;

    return {
      clipped,
      collisions,
      visibleCount,
      horizontalOverflow: scrollWidth > clientWidth,
      scrollWidth,
      clientWidth,
    };
  });

  expect(result.clipped, `Clipped overlays: ${result.clipped.join('; ')}`).toEqual([]);
  expect(result.collisions, `Collisions: ${result.collisions.join('; ')}`).toEqual([]);
  expect(
    result.horizontalOverflow,
    `Horizontal overflow: ${result.scrollWidth} > ${result.clientWidth}`,
  ).toBe(false);
  expect(result.visibleCount).toBeGreaterThan(0);
}

async function visibleLabelIds(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const frame = document.querySelector('[data-testid="pareto3d-frame"]');
    if (!frame) return [];
    return Array.from(frame.querySelectorAll('.p3d-label'))
      .filter((el) => {
        const st = getComputedStyle(el);
        return st.display !== 'none' && Number(st.opacity) >= 0.5;
      })
      .map((el) => (el as HTMLElement).dataset.pointId || '');
  });
}

async function readMethodPopover(page: Page) {
  return page.evaluate(() => {
    const frame = document.querySelector('[data-testid="pareto3d-frame"]') as HTMLElement;
    const pop = frame.querySelector('[data-testid="method-detail-popover"]') as HTMLElement;
    const f = frame.getBoundingClientRect();
    const r = pop.getBoundingClientRect();
    return {
      open: pop.dataset.open === 'true' && getComputedStyle(pop).visibility === 'visible',
      pointId: pop.dataset.pointId || '',
      insideFrame:
        r.width > 0 &&
        r.height > 0 &&
        r.left >= f.left &&
        r.right <= f.right &&
        r.top >= f.top &&
        r.bottom <= f.bottom,
      horizontalOverflow:
        document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });
}

test.describe('Animated 3D Pareto 4-beat walkthrough', () => {
  test('desktop 1440x900: all 4 beats, Play/Pause/Replay, 0 idle rAF, manual handoff, dataset switch & popover', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await installRafCounter(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    const res = await page.goto('/papers/context-folding');
    expect(res?.status()).toBe(200);

    const frame = page.getByTestId('pareto3d-frame');
    await expect(frame.locator('canvas')).toBeVisible({ timeout: 15_000 });
    await frame.scrollIntoViewIfNeeded();

    const stage = frame.locator('.p3d-stage');
    const playBtn = page.getByTestId('pareto-walkthrough-play');
    const caption = page.getByTestId('pareto-walkthrough-caption');
    const inspector = page.getByTestId('pareto3d-inspector');

    // Touch targets >= 44px on walkthrough bar
    const buttonHeights = await page.evaluate(() => {
      const bar = document.querySelector('[data-testid="pareto-walkthrough-bar"]');
      if (!bar) return [];
      return Array.from(bar.querySelectorAll('button')).map((btn) =>
        Math.round(btn.getBoundingClientRect().height),
      );
    });
    expect(buttonHeights).toHaveLength(5);
    for (const h of buttonHeights) {
      expect(h).toBeGreaterThanOrEqual(44);
    }

    // Auto-walkthrough triggers on viewport intersection
    await expect(stage).toHaveAttribute('data-walkthrough-state', 'playing', { timeout: 5_000 });
    await expect(playBtn).toContainText('Pause');

    // Offscreen gate: scrolling the 3D stage out of view cancels its rAF loop immediately
    // (Beat 0 is 2.2s, so remaining at step 0 across 2.5s offscreen proves 0 offscreen ticks).
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const stepWhenOffscreen = await stage.getAttribute('data-walkthrough-step');
    await page.waitForTimeout(2500);
    expect(await stage.getAttribute('data-walkthrough-step')).toBe(stepWhenOffscreen);

    // Scroll back into view and verify Pause yields strict 0 global idle rAF over 500ms
    await frame.scrollIntoViewIfNeeded();
    await expect(stage).toHaveAttribute('data-walkthrough-state', 'playing', { timeout: 3_000 });
    await playBtn.click();
    await expect(stage).toHaveAttribute('data-walkthrough-state', 'paused');
    await expect(playBtn).toContainText('Play');
    await page.waitForTimeout(80);
    expect(await measureRafDelta(page, 500)).toBe(0);

    // Beat 0 (Full KV): only Group A risen, caption + inspector synced, 0 clipping, 0 idle rAF
    await page.locator('[data-walkthrough-btn="0"]').click();
    await expect(stage).toHaveAttribute('data-walkthrough-step', '0');
    await expect(stage).toHaveAttribute('data-walkthrough-state', 'paused', { timeout: 4_000 });
    await expect(caption).toContainText('Full KV baseline');
    await expect(caption).toContainText('576.0 MiB');
    expect(await caption.innerText()).not.toMatch(UNICODE_DASH_RE);
    await expect(inspector).toContainText('Full KV (100% BF16)');
    await expect(page.getByTestId('metric-mem')).toContainText('576.0 MiB');
    await page.waitForTimeout(200);
    expect(await visibleLabelIds(page)).toEqual(['full_kv']);
    await assertZeroClippingAndOverflow(page);
    expect(await measureRafDelta(page, 500)).toBe(0);

    // Beat 1 (Eviction at 8x): Group A + Group B risen, Group C gated off (< 0.55), 0 idle rAF
    await page.locator('[data-walkthrough-btn="1"]').click();
    await expect(stage).toHaveAttribute('data-walkthrough-step', '1');
    await expect(stage).toHaveAttribute('data-walkthrough-state', 'paused', { timeout: 4_000 });
    await expect(caption).toContainText('Eviction drop-off');
    await expect(caption).toContainText('25.0% retrieval');
    await expect(caption).toContainText('59.8% aggregation');
    expect(await caption.innerText()).not.toMatch(UNICODE_DASH_RE);
    await expect(inspector).toContainText('H2O-Q4 + Replay');
    await page.waitForTimeout(200);
    const beat1Labels = (await visibleLabelIds(page)).sort();
    expect(beat1Labels).toEqual(['full_kv', 'h2o_q4_noreplay', 'h2o_q4_replay']);
    expect(beat1Labels).not.toContain('cf_count_realloc');
    await assertZeroClippingAndOverflow(page);
    expect(await measureRafDelta(page, 500)).toBe(0);

    // Beat 2 (Folding ridge): Group C rises + frontier ridge sweeps + hero focused
    await page.locator('[data-walkthrough-btn="2"]').click();
    await expect(stage).toHaveAttribute('data-walkthrough-step', '2');
    await expect(stage).toHaveAttribute('data-walkthrough-state', 'paused', { timeout: 4_000 });
    await expect(caption).toContainText('Context Folding ridge');
    await expect(caption).toContainText('71.99 MiB');
    await expect(caption).toContainText('CF-Count-Realloc');
    expect(await caption.innerText()).not.toMatch(UNICODE_DASH_RE);
    await expect(inspector).toContainText('CF-Count-Realloc (default)');
    await page.waitForTimeout(200);
    expect((await visibleLabelIds(page)).sort()).toEqual([
      'cf_count_realloc',
      'cf_count_realloc_noreplay',
      'full_kv',
    ]);
    await expect(frame.locator('.p3d-frontier-handle')).toHaveCSS('opacity', '1');
    await assertZeroClippingAndOverflow(page);
    expect(await measureRafDelta(page, 500)).toBe(0);

    // Beat 3 (Explore all): settled canonical Hero 3D, Replay button, auto-opened Explore controls, 0 idle rAF
    await page.locator('[data-walkthrough-btn="3"]').click();
    await expect(stage).toHaveAttribute('data-walkthrough-step', '3');
    await expect(stage).toHaveAttribute('data-walkthrough-state', 'settled', { timeout: 4_000 });
    await expect(caption).toContainText('Explore all');
    await expect(playBtn).toContainText('Replay');
    await expect(page.getByTestId('pareto-explore-controls')).toHaveAttribute('open', '');
    await page.waitForTimeout(200);
    const beat3Labels = await visibleLabelIds(page);
    expect(beat3Labels).toContain('full_kv');
    expect(beat3Labels).toContain('cf_count_realloc');
    expect(beat3Labels.length).toBeGreaterThan(2);
    await assertZeroClippingAndOverflow(page);
    expect(await measureRafDelta(page, 500)).toBe(0);

    // Method references accept either live Zenodo URL (post-merge) or forthcoming text (pre-merge)
    const refsEl = page.getByTestId('method-references');
    await expect(refsEl).toBeVisible();
    const refsHtml = await refsEl.innerHTML();
    const refsText = await refsEl.innerText();
    expect(
      refsHtml.includes('zenodo.org/records/25174623') || /forthcoming/i.test(refsText),
    ).toBe(true);

    // All 4 camera presets remain collision-free and clip-free
    for (const preset of ['side', 'front', 'top', 'hero'] as const) {
      await page.locator(`button[data-preset="${preset}"]`).click();
      await page.waitForTimeout(700);
      await assertZeroClippingAndOverflow(page);
    }

    // Manual interaction handoff: clicking Replay starts playback, clicking Side cancels immediately to Step 3
    await playBtn.click();
    await expect(stage).toHaveAttribute('data-walkthrough-state', 'playing');
    await page.locator('button[data-preset="side"]').click();
    await expect(stage).toHaveAttribute('data-walkthrough-step', '3');
    await expect(stage).toHaveAttribute('data-walkthrough-state', 'settled');
    await page.locator('button[data-preset="hero"]').click();
    await page.waitForTimeout(650);

    // Desktop method detail popover opens inside frame and closes cleanly
    await frame.locator('.p3d-label[data-point-id="cf_count_realloc"]').click();
    await page.waitForTimeout(220);
    const pop = await readMethodPopover(page);
    expect(pop.open).toBe(true);
    expect(pop.pointId).toBe('cf_count_realloc');
    expect(pop.insideFrame).toBe(true);
    expect(pop.horizontalOverflow).toBe(false);
    await expect(page.getByTestId('method-popover-jump-table')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('method-detail-popover')).toHaveAttribute('data-open', 'false');

    // Dataset switching updates walkthrough captions dynamically (confirmatory tab + More benchmarks select)
    await page.locator('button[role="tab"][data-dataset="qwen2_5_3b_4k_confirm"]').click();
    await expect(stage).toHaveAttribute('data-walkthrough-step', '3');
    await expect(stage).toHaveAttribute('data-walkthrough-state', 'settled');
    await expect(page.locator('[data-walkthrough-btn="1"]')).toContainText('Baselines');
    await page.locator('[data-walkthrough-btn="0"]').click();
    await expect(stage).toHaveAttribute('data-walkthrough-state', 'paused', { timeout: 4_000 });
    await expect(caption).toContainText('144.0 MiB');
    expect(await caption.innerText()).not.toMatch(UNICODE_DASH_RE);
    await page.locator('[data-walkthrough-btn="2"]').click();
    await expect(stage).toHaveAttribute('data-walkthrough-state', 'paused', { timeout: 4_000 });
    await expect(caption).toContainText('21.58 MiB');
    expect(await caption.innerText()).not.toMatch(UNICODE_DASH_RE);
    await assertZeroClippingAndOverflow(page);

    await page.getByTestId('more-benchmarks-select').selectOption('qwen2_5_3b_16k');
    await expect(stage).toHaveAttribute('data-walkthrough-step', '3');
    await assertZeroClippingAndOverflow(page);

    expect(errors).toEqual([]);
  });

  test('full Replay auto-plays Beats 0..3 and settles with 0 idle rAF burn', async ({ page }) => {
    test.setTimeout(60_000);
    await installRafCounter(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/papers/context-folding');

    const frame = page.getByTestId('pareto3d-frame');
    await expect(frame.locator('canvas')).toBeVisible({ timeout: 15_000 });
    await frame.scrollIntoViewIfNeeded();

    const stage = frame.locator('.p3d-stage');
    const playBtn = page.getByTestId('pareto-walkthrough-play');

    // Wait for full 8.8s auto-walkthrough pass to finish and settle naturally
    await expect(stage).toHaveAttribute('data-walkthrough-state', 'settled', { timeout: 18_000 });
    await expect(stage).toHaveAttribute('data-walkthrough-step', '3');
    await expect(playBtn).toContainText('Replay');

    // Confirm strict 0 idle rAF over 500ms after settlement
    await page.waitForTimeout(150);
    expect(await measureRafDelta(page, 500)).toBe(0);
  });

  test('prefers-reduced-motion: mounts settled at Step 3 with 0 rAF and snaps steps synchronously', async ({
    page,
  }) => {
    test.setTimeout(45_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await installRafCounter(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/papers/context-folding');

    const frame = page.getByTestId('pareto3d-frame');
    await expect(frame.locator('canvas')).toBeVisible({ timeout: 15_000 });
    await frame.scrollIntoViewIfNeeded();

    const stage = frame.locator('.p3d-stage');
    await expect(stage).toHaveAttribute('data-walkthrough-state', 'reduced');
    await expect(stage).toHaveAttribute('data-walkthrough-step', '3');
    await expect(page.getByTestId('pareto-walkthrough-play')).toContainText('Replay');

    // Zero rAF at rest
    await page.waitForTimeout(100);
    expect(await measureRafDelta(page, 500)).toBe(0);

    // Stepping through Beats 0 -> 1 -> 2 -> 3 snaps synchronously with 0 rAF
    const rafBeforeSteps = await page.evaluate(
      () => (window as Window & { __rafCount?: number }).__rafCount ?? 0,
    );
    for (const step of [0, 1, 2, 3] as const) {
      await page.locator(`[data-walkthrough-btn="${step}"]`).click();
      await expect(stage).toHaveAttribute('data-walkthrough-step', String(step));
      await expect(stage).toHaveAttribute('data-walkthrough-state', 'reduced');
      await assertZeroClippingAndOverflow(page);
    }
    await page.waitForTimeout(200);
    const rafAfterSteps = await page.evaluate(
      () => (window as Window & { __rafCount?: number }).__rafCount ?? 0,
    );
    expect(rafAfterSteps - rafBeforeSteps).toBe(0);
  });

  test('mobile 390x844 touch: all 4 beats zero clipping, zero overflow, pan-y scroll safety, touch popover', async ({
    browser,
  }) => {
    test.setTimeout(75_000);
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await installRafCounter(page);
    const res = await page.goto('/papers/context-folding');
    expect(res?.status()).toBe(200);

    const frame = page.getByTestId('pareto3d-frame');
    await expect(frame.locator('canvas')).toBeVisible({ timeout: 15_000 });
    await frame.scrollIntoViewIfNeeded();

    const stage = frame.locator('.p3d-stage');

    // Touch action preserves vertical page scrolling
    const touchAction = await frame
      .locator('canvas')
      .evaluate((el) => getComputedStyle(el).touchAction);
    expect(touchAction).toBe('pan-y');

    // Walkthrough controls >= 44px height with zero page overflow
    const playBox = await page.getByTestId('pareto-walkthrough-play').boundingBox();
    expect(playBox).not.toBeNull();
    expect(playBox!.height).toBeGreaterThanOrEqual(44);
    expect(playBox!.x + playBox!.width).toBeLessThanOrEqual(390);

    for (const step of [0, 1, 2, 3] as const) {
      const btn = page.locator(`[data-walkthrough-btn="${step}"]`);
      await btn.scrollIntoViewIfNeeded();
      await btn.tap();
      await expect(stage).toHaveAttribute('data-walkthrough-step', String(step));
      await expect(stage).toHaveAttribute(
        'data-walkthrough-state',
        step === 3 ? 'settled' : 'paused',
        { timeout: 4_000 },
      );
      await page.waitForTimeout(200);
      await assertZeroClippingAndOverflow(page);
      expect(await measureRafDelta(page, 500)).toBe(0);
    }

    // Touch tap on hero callout opens detail popover cleanly inside mobile frame
    const heroLabel = frame.locator('.p3d-label[data-point-id="cf_count_realloc"]');
    await expect(heroLabel).toBeVisible();
    await heroLabel.tap();
    await page.waitForTimeout(250);
    const pop = await readMethodPopover(page);
    expect(pop.open).toBe(true);
    expect(pop.pointId).toBe('cf_count_realloc');
    expect(pop.insideFrame).toBe(true);
    expect(pop.horizontalOverflow).toBe(false);

    await frame.locator('.p3d-mp-close').tap();
    await expect(page.getByTestId('method-detail-popover')).toHaveAttribute('data-open', 'false');

    expect(errors).toEqual([]);
    await context.close();
  });
});
