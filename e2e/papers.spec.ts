import { expect, test, type Page } from '@playwright/test';

async function assertNoOverlayClipping(page: Page) {
  const result = await page.evaluate(() => {
    const frame = document.querySelector('[data-testid="pareto3d-frame"]');
    if (!frame) return { ok: false, reason: 'missing frame', clipped: [] as string[] };
    const fRect = frame.getBoundingClientRect();
    const els = Array.from(
      frame.querySelectorAll('.p3d-label, .p3d-axis-title, .p3d-axis-tick, .p3d-vol-label'),
    );
    const clipped: string[] = [];
    let visibleCount = 0;

    for (const el of els) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || Number(style.opacity) < 0.1) continue;
      visibleCount += 1;
      const r = el.getBoundingClientRect();
      // Allow 1px subpixel rounding tolerance inside the frame border.
      if (
        r.left < fRect.left - 1 ||
        r.right > fRect.right + 1 ||
        r.top < fRect.top - 1 ||
        r.bottom > fRect.bottom + 1
      ) {
        clipped.push(
          `${el.className}("${el.textContent?.trim()}"): [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}] vs frame [${Math.round(fRect.left)},${Math.round(fRect.top)},${Math.round(fRect.right)},${Math.round(fRect.bottom)}]`,
        );
      }
    }
    const horizontalOverflow = document.documentElement.scrollWidth > window.innerWidth + 1;
    return {
      ok: clipped.length === 0 && visibleCount > 0 && !horizontalOverflow,
      visibleCount,
      clipped,
      horizontalOverflow,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    };
  });

  expect(result.clipped, `Clipped overlays: ${result.clipped.join('; ')}`).toEqual([]);
  expect(result.horizontalOverflow, `Horizontal overflow: ${result.scrollWidth} > ${result.innerWidth}`).toBe(false);
  expect(result.visibleCount).toBeGreaterThan(0);
}

test.describe('Papers index and Context Folding 3D Pareto specimen', () => {
  test('renders /papers index and links cleanly to /papers/context-folding', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    const res = await page.goto('/papers');
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle('Papers | JJH DIGITAL');
    await expect(page.getByRole('heading', { level: 1, name: 'Papers' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Context Folding/i }).first()).toHaveAttribute(
      'href',
      '/papers/context-folding',
    );
    expect(errors).toEqual([]);
  });

  test('renders interactive 3D voxel Pareto frontier, presets, inspector, and zero clipping on desktop 1440x900', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    const res = await page.goto('/papers/context-folding');
    expect(res?.status()).toBe(200);

    const canvas = page.locator('[data-testid="pareto3d-frame"] canvas');
    await expect(canvas).toBeVisible({ timeout: 10_000 });

    // Wait briefly for entrance voxel rise to finish.
    await page.waitForTimeout(850);
    await assertNoOverlayClipping(page);

    // Verify default pinned inspector displays exact Context Folding metrics.
    const inspector = page.getByTestId('pareto3d-inspector');
    await expect(inspector).toContainText('Context Folding (Ours)');
    await expect(page.getByTestId('metric-comp')).toContainText('7.80x');
    await expect(page.getByTestId('metric-retr')).toContainText('41.7%');
    await expect(page.getByTestId('metric-agg')).toContainText('38.5%');
    await expect(page.getByTestId('metric-mem')).toContainText('99.1 MiB');
    await expect(page.getByTestId('metric-ppl')).toContainText('PPL 13.77');

    // Switch camera presets and check zero clipping on Side & Top-Down views.
    await page.locator('button[data-preset="side"]').click();
    await expect(page.locator('button[data-preset="side"]')).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(700);
    await assertNoOverlayClipping(page);

    await page.locator('button[data-preset="top"]').click();
    await expect(page.locator('button[data-preset="top"]')).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(700);
    await assertNoOverlayClipping(page);

    // Toggle Dominated Volume off and back on.
    const volBtn = page.getByTestId('toggle-dominated-volume');
    await volBtn.click();
    await expect(volBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(volBtn).toContainText('Off');
    await volBtn.click();
    await expect(volBtn).toHaveAttribute('aria-pressed', 'true');

    // Select another method via inspector dropdown and verify decode settles to exact metrics.
    await page.getByLabel('Inspect method').selectOption('full_kv');
    await page.waitForTimeout(260);
    await expect(inspector).toContainText('Full KV (100% Oracle)');
    await expect(page.getByTestId('metric-comp')).toContainText('1.00x');
    await expect(page.getByTestId('metric-mem')).toContainText('773.0 MiB');

    // Switch to Qwen2.5-3B (GQA 8:1) tab: preserves the selected method (Full KV) across models for direct comparison.
    const qwenTab = page.locator('button[role="tab"][data-dataset="qwen2_5_3b"]');
    await qwenTab.click();
    await expect(qwenTab).toHaveAttribute('aria-selected', 'true');
    await page.waitForTimeout(850);
    await expect(inspector).toContainText('Full KV (100% Oracle)');
    await expect(page.getByTestId('metric-retr')).toContainText('100.0%');
    await expect(page.getByTestId('metric-mem')).toContainText('144.5 MiB');
    await assertNoOverlayClipping(page);

    // Select Context Folding (Ours) on Qwen2.5-3B and verify exact sealed metrics.
    await page.getByLabel('Inspect method').selectOption('hybrid_novel');
    await page.waitForTimeout(260);
    await expect(inspector).toContainText('Context Folding (Ours)');
    await expect(page.getByTestId('metric-comp')).toContainText('7.38x');
    await expect(page.getByTestId('metric-retr')).toContainText('41.7%');
    await expect(page.getByTestId('metric-agg')).toContainText('66.4%');
    await expect(page.getByTestId('metric-mem')).toContainText('19.6 MiB');
    await expect(page.getByTestId('metric-ppl')).toContainText('PPL 15.40');

    // Switch back to SmolLM2-1.7B cleanly (stays on Context Folding).
    const smolTab = page.locator('button[role="tab"][data-dataset="smollm2_1_7b"]');
    await smolTab.click();
    await expect(smolTab).toHaveAttribute('aria-selected', 'true');
    await page.waitForTimeout(300);
    await expect(page.getByTestId('metric-comp')).toContainText('7.80x');
    await expect(page.getByTestId('metric-mem')).toContainText('99.1 MiB');

    // Verify all controls meet >= 44px touch target height.
    const smallButtons = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('.specimen-btn, .specimen-paper-btn, .paper-back-link'));
      return buttons
        .filter((el) => el.getBoundingClientRect().height < 43.5)
        .map((el) => `${el.textContent?.trim()}: ${Math.round(el.getBoundingClientRect().height)}px`);
    });
    expect(smallButtons).toEqual([]);
    expect(errors).toEqual([]);
  });

  for (const vp of [
    { name: '402x874', width: 402, height: 874 },
    { name: '390x844', width: 390, height: 844 },
  ]) {
    test(`keeps projected labels strictly inside frame with zero horizontal overflow at ${vp.name}`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/papers/context-folding');
      await expect(page.locator('[data-testid="pareto3d-frame"] canvas')).toBeVisible({ timeout: 10_000 });
      await page.waitForTimeout(850);
      await assertNoOverlayClipping(page);

      // Select Atomic Spans (P1) (the label that clipped in the earlier dark prototype) and verify strict containment.
      await page.getByLabel('Inspect method').selectOption('sparse_only');
      await page.waitForTimeout(260);
      await expect(page.getByTestId('pareto3d-inspector')).toContainText('Atomic Spans Only (P1)');
      await assertNoOverlayClipping(page);

      // Switch to Qwen2.5-3B on mobile (preserves sparse_only) and verify zero clipping or horizontal overflow.
      await page.locator('button[role="tab"][data-dataset="qwen2_5_3b"]').click();
      await page.waitForTimeout(850);
      await expect(page.getByTestId('metric-agg')).toContainText('32.2%');
      await page.getByLabel('Inspect method').selectOption('hybrid_novel');
      await page.waitForTimeout(260);
      await expect(page.getByTestId('metric-agg')).toContainText('66.4%');
      await assertNoOverlayClipping(page);
      expect(errors).toEqual([]);
    });
  }

  test('honors prefers-reduced-motion: reduce with immediate settle', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/papers/context-folding');
    await expect(page.locator('[data-testid="pareto3d-frame"] canvas')).toBeVisible({ timeout: 10_000 });
    await page.getByLabel('Inspect method').selectOption('h2o_age_norm');
    // Immediately settled without decode frames.
    await expect(page.getByTestId('metric-comp')).toContainText('6.72x');
    await expect(page.getByTestId('metric-ppl')).toContainText('PPL 12.59');
  });
});

test.describe('Papers no-JS crawlability and SEO metadata', () => {
  test.use({ javaScriptEnabled: false });

  test('serves complete SSR results table, metadata, JSON-LD, and sitemap entries without JS', async ({
    page,
    request,
  }) => {
    const res = await page.goto('/papers/context-folding');
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle('Context Folding | JJH DIGITAL');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://jjhdigital.com/papers/context-folding',
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      'https://jjhdigital.com/papers/context-folding',
    );

    // Complete 10-row sealed blind_test tables for both models are readable in SSR HTML without JS.
    await expect(page.locator('.paper-table[data-dataset="smollm2_1_7b"] tbody tr')).toHaveCount(10);
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b"] tbody tr')).toHaveCount(10);
    await expect(page.locator('.paper-table[data-dataset="smollm2_1_7b"]')).toContainText('Context Folding (Ours)');
    await expect(page.locator('.paper-table[data-dataset="smollm2_1_7b"]')).toContainText('7.80x');
    await expect(page.locator('.paper-table[data-dataset="smollm2_1_7b"]')).toContainText('99.1 MiB');
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b"]')).toContainText('7.38x');
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b"]')).toContainText('66.4%');
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b"]')).toContainText('19.6 MiB');
    await expect(page.locator('body')).not.toContainText(/Jake Harris/i);

    const schema = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
    expect(schema['@context']).toBe('https://schema.org');
    expect(schema['@graph'].some((n: { '@type': string }) => n['@type'] === 'ScholarlyArticle')).toBe(true);
    expect(schema['@graph'].some((n: { '@type': string }) => n['@type'] === 'Dataset')).toBe(true);
    expect(schema['@graph'].some((n: { '@type': string }) => n['@type'] === 'Person')).toBe(false);

    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    const xml = await sitemap.text();
    expect(xml).toContain('<loc>https://jjhdigital.com/papers</loc>');
    expect(xml).toContain('<loc>https://jjhdigital.com/papers/context-folding</loc>');
  });
});
