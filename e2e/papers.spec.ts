import { expect, test, type Page } from '@playwright/test';

async function assertNoOverlayClipping(page: Page) {
  const result = await page.evaluate(() => {
    const frame = document.querySelector('[data-testid="pareto3d-frame"]');
    if (!frame) return { ok: false, reason: 'missing frame', clipped: [] as string[], collisions: [] as string[] };
    const fRect = frame.getBoundingClientRect();
    const els = Array.from(
      frame.querySelectorAll('.p3d-label, .p3d-axis-title, .p3d-axis-tick'),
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

    const horizontalOverflow = document.documentElement.scrollWidth > document.documentElement.clientWidth;
    return {
      ok: clipped.length === 0 && collisions.length === 0 && visibleCount > 0 && !horizontalOverflow,
      visibleCount,
      clipped,
      collisions,
      horizontalOverflow,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    };
  });

  expect(result.clipped, `Clipped overlays: ${result.clipped.join('; ')}`).toEqual([]);
  expect(result.collisions, `Overlapping overlays: ${result.collisions.join('; ')}`).toEqual([]);
  expect(result.horizontalOverflow, `Horizontal overflow: ${result.scrollWidth} > ${result.innerWidth}`).toBe(false);
  expect(result.visibleCount).toBeGreaterThan(0);
}

type FrontierTipSnapshot = {
  open: boolean;
  text: string;
  insideFrame: boolean;
  horizontalOverflow: boolean;
};

async function readFrontierTip(page: Page): Promise<FrontierTipSnapshot> {
  return page.evaluate(() => {
    const frame = document.querySelector('[data-testid="pareto3d-frame"]') as HTMLElement;
    const tip = frame.querySelector('.p3d-frontier-tip') as HTMLElement;
    const f = frame.getBoundingClientRect();
    const r = tip.getBoundingClientRect();
    return {
      open: tip.dataset.open === 'true' && getComputedStyle(tip).visibility === 'visible',
      text: tip.innerText.replace(/\s+/g, ' ').trim(),
      // Strictly inside: the plate may not touch or cross the frame's border box.
      insideFrame:
        r.width > 0 &&
        r.left > f.left &&
        r.right < f.right &&
        r.top > f.top &&
        r.bottom < f.bottom,
      horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });
}

type MethodPopoverSnapshot = {
  open: boolean;
  pointId: string;
  text: string;
  insideFrame: boolean;
  horizontalOverflow: boolean;
};

async function readMethodPopover(page: Page): Promise<MethodPopoverSnapshot> {
  return page.evaluate(() => {
    const frame = document.querySelector('[data-testid="pareto3d-frame"]') as HTMLElement;
    const pop = frame.querySelector('[data-testid="method-detail-popover"]') as HTMLElement;
    const f = frame.getBoundingClientRect();
    const r = pop.getBoundingClientRect();
    return {
      open: pop.dataset.open === 'true' && getComputedStyle(pop).visibility === 'visible',
      pointId: pop.dataset.pointId || '',
      text: pop.innerText.replace(/\s+/g, ' ').trim(),
      insideFrame:
        r.width > 0 &&
        r.height > 0 &&
        r.left > f.left &&
        r.right < f.right &&
        r.top > f.top &&
        r.bottom < f.bottom,
      horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });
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

async function pillarClientPoint(
  page: Page,
  pointId: string,
): Promise<{ x: number; y: number; hitTag: string }> {
  return page.evaluate((id) => {
    const frame = document.querySelector('[data-testid="pareto3d-frame"]') as HTMLElement;
    const label = frame.querySelector(`.p3d-label[data-point-id="${id}"]`) as HTMLElement;
    const f = frame.getBoundingClientRect();
    const px = Number(label.dataset.pillarX);
    const py = Number(label.dataset.pillarY);
    const x = f.left + px;
    const y = f.top + py;
    return { x, y, hitTag: document.elementFromPoint(x, y)?.tagName || '' };
  }, pointId);
}

// Canvas points on a ring around the ridge handle. The ridge passes through the handle, so
// some of these lie on the beam itself, away from every DOM label and the handle.
async function ridgeProbePoints(page: Page): Promise<{ x: number; y: number }[]> {
  const handle = page.locator('.p3d-frontier-handle');
  await expect(handle).toHaveCSS('opacity', '1');
  const box = (await handle.boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const points: { x: number; y: number }[] = [];
  for (const radius of [44, 70, 28, 100]) {
    for (let i = 0; i < 36; i++) {
      const angle = (i / 36) * Math.PI * 2;
      points.push({ x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius });
    }
  }
  const onCanvas = await page.evaluate(
    (pts) => pts.map((pt) => document.elementFromPoint(pt.x, pt.y)?.tagName === 'CANVAS'),
    points,
  );
  return points.filter((_, i) => onCanvas[i]);
}

async function activateRidge(page: Page, mode: 'hover' | 'tap'): Promise<{ x: number; y: number }> {
  for (const pt of await ridgeProbePoints(page)) {
    if (mode === 'hover') await page.mouse.move(pt.x, pt.y);
    else await page.touchscreen.tap(pt.x, pt.y);
    await page.waitForTimeout(60);
    if ((await readFrontierTip(page)).open) return pt;
  }
  throw new Error(`No point on the frontier ridge opened its tooltip by ${mode}.`);
}

function expectFrontierCopy(text: string) {
  expect(text).toContain('3D Pareto Frontier');
  expect(text).toContain('3 non-dominated methods');
  expect(text).toContain('No rival matches or exceeds all axes and improves at least one.');
  // Default main-only confirmatory 16K N=64 frontier: Full KV -> CF-Count-Realloc -> CF (no replay).
  const order = ['Full KV (Oracle) 1.00x', 'CF-Count-Realloc 8.00x', 'CF (no replay) 8.00x'].map(
    (row) => text.lastIndexOf(row),
  );
  expect(order.every((idx) => idx >= 0)).toBe(true);
  expect([...order].sort((a, b) => a - b)).toEqual(order);
  expect(text).toContain('8.00x · 71.9% R · 79.5% A');
  expect(text).toMatch(
    /Full KV \(Oracle\) to CF-Count-Realloc Compression \+7\.00x Retrieval -17\.2 pts Aggregation -9\.2 pts|CF-Count-Realloc to CF \(no replay\) Compression 0\.00x Retrieval -28\.9 pts Aggregation \+4\.9 pts/,
  );
  expect(text).not.toMatch(/[\u2012-\u2015]/);
  expect(text).not.toMatch(/\(Ours\)|Context Folding 2\.0|Paper v0\d/i);
}

test.describe('Papers index and Context Folding 3D Pareto figure', () => {
  test('renders /papers index with Read paper wording and click-to-reveal footer Email', async ({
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
    await expect(page.locator('.paper-lead')).toHaveCount(0);
    await expect(page.locator('.paper-list-meta')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('Qwen2.5-7B, Qwen2.5-3B & SmolLM2-1.7B');
    await expect(page.locator('body')).not.toContainText(
      'Research notes and evaluations published by JJH DIGITAL.',
    );
    await expect(page.locator('.paper-list-title')).toContainText(
      'Context Folding Compresses KV Caches',
    );
    const summary = page.locator('.paper-index .paper-summary');
    await expect(summary.locator('p')).toHaveCount(1);
    await expect(summary).toContainText('without retraining');
    await expect(summary).toContainText('6.7x to 8x');
    await expect(summary).toContainText('total context bandwidth');
    await expect(summary).toContainText('memory-quality Pareto frontier');
    await expect(summary).toContainText('6.4x');
    await expect(summary).toContainText('+20-39%');
    await expect(page.getByRole('link', { name: 'Read paper' })).toHaveAttribute(
      'href',
      '/papers/context-folding',
    );
    await expect(page.locator('body')).not.toContainText(/Open specimen/i);
    await expect(page.locator('body')).not.toContainText(/[\u2013\u2014]/);

    // Footer click-to-reveal Email button copies site.email and expands without navigating to mailto:
    const emailBtn = page.locator('.paper-footer button.homepage-email-button');
    await expect(emailBtn).toBeVisible();
    await expect(emailBtn).toHaveAttribute('data-variant', 'click-reveal');
    await expect(emailBtn).not.toHaveAttribute('data-expanded', 'true');
    await emailBtn.click();
    await expect(emailBtn).toHaveAttribute('data-expanded', 'true');
    await expect(emailBtn).toHaveAttribute('data-copied', 'true');
    await expect(page.locator('.paper-footer .email-feedback')).toHaveText('Copied to clipboard');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('jake@jjhdigital.com');
    await expect(page).toHaveURL(/\/papers$/);

    // Mobile 390x844 regression: balanced title wrapping and 0px horizontal shift on Email double-click / fallback.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: () => Promise.reject(new Error('denied')) },
        configurable: true,
      });
    });
    await page.waitForTimeout(100);
    const titleTextWrap = await page
      .locator('.paper-list-title')
      .evaluate((el) => getComputedStyle(el).textWrap);
    expect(titleTextWrap).toBe('balance');
    const beforeRight = Math.round((await emailBtn.boundingBox())!.x + (await emailBtn.boundingBox())!.width);
    await emailBtn.click();
    await page.waitForTimeout(420);
    const afterFallbackRight = Math.round((await emailBtn.boundingBox())!.x + (await emailBtn.boundingBox())!.width);
    await emailBtn.click();
    await page.waitForTimeout(200);
    const afterDoubleRight = Math.round((await emailBtn.boundingBox())!.x + (await emailBtn.boundingBox())!.width);
    expect(afterFallbackRight).toBe(beforeRight);
    expect(afterDoubleRight).toBe(beforeRight);

    expect(errors).toEqual([]);
  });

  test('renders interactive 3D voxel Pareto frontier, clickable labels, method explainers, guide tabs, and zero clipping on desktop 1440x900', async ({
    page,
    context,
  }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.setViewportSize({ width: 1440, height: 900 });
    const res = await page.goto('/papers/context-folding');
    expect(res?.status()).toBe(200);

    // Extended publication details are available from the folio.
    await expect(page.locator('.paper-protocol')).toBeHidden();
    await page.getByTestId('protocol-disclosure-toggle').click();
    await expect(page.locator('.paper-kicker')).toHaveCount(0);
    await expect(page.getByTestId('paper-author-slot')).toContainText(
      'Author Jake Harris · Publisher JJH Digital',
    );
    await expect(
      page.locator('.paper-protocol a[href="https://orcid.org/0009-0004-4292-7223"]'),
    ).toBeVisible();
    const protocolCols = await page.evaluate(() => {
      const el = document.querySelector('.paper-protocol');
      if (!el) return 0;
      return getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length;
    });
    expect(protocolCols).toBe(2);
    await expect(page.getByTestId('paper-link-slot')).toContainText('Paper PDF (forthcoming)');
    await expect(page.getByTestId('paper-link-slot')).toContainText('Zenodo DOI (forthcoming)');
    await expect(page.getByTestId('paper-link-slot')).toContainText('arXiv cs.LG (forthcoming)');
    await expect(page.getByTestId('paper-link-slot')).toContainText('Code & Eval (forthcoming)');
    await expect(
      page.locator(
        '.paper-protocol a[href="https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct"]',
      ),
    ).toBeVisible();
    await expect(
      page.locator('.paper-protocol a[href="https://huggingface.co/Qwen/Qwen2.5-3B-Instruct"]'),
    ).toBeVisible();
    await expect(
      page.locator('.paper-protocol a[href="https://huggingface.co/Qwen/Qwen2.5-7B-Instruct"]'),
    ).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/[\u2013\u2014]/);

    const canvas = page.locator('[data-testid="pareto3d-frame"] canvas');
    await expect(canvas).toBeVisible({ timeout: 10_000 });

    await canvas.scrollIntoViewIfNeeded();
    // Wait briefly for entrance voxel rise to finish.
    await page.waitForTimeout(850);
    await assertNoOverlayClipping(page);

    // Verify Hero 3D +X/+Y/+Z octant: KV Compression (x) 1->9 left-to-right,
    // Exact Retrieval (y) 0->100 left-to-right, and Distributed Aggregation (z)
    // 0->100 bottom-to-top on the far-left edge.
    const heroAxes = await page.evaluate(() => {
      const frame = document.querySelector('[data-testid="pareto3d-frame"]')!;
      const fRect = frame.getBoundingClientRect();
      const midX = fRect.left + fRect.width / 2;
      const ticks = Array.from(frame.querySelectorAll('.p3d-axis-tick'))
        .filter((el) => {
          const st = getComputedStyle(el);
          return st.display !== 'none' && Number(st.opacity) >= 0.1;
        })
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            axis: (el as HTMLElement).dataset.axis || '',
            val: Number(el.textContent?.trim()),
            cx: r.left + r.width / 2,
            cy: r.top + r.height / 2,
          };
        });
      const byAxis = (ax: string) =>
        ticks.filter((t) => t.axis === ax).sort((a, b) => a.val - b.val);
      const x = byAxis('x');
      const y = byAxis('y');
      const z = byAxis('z');
      return {
        xCount: x.length,
        yCount: y.length,
        zCount: z.length,
        xLeftToRight: x.length >= 2 && x.every((t, i, arr) => i === 0 || t.cx > arr[i - 1].cx),
        yLeftToRight: y.length >= 2 && y.every((t, i, arr) => i === 0 || t.cx > arr[i - 1].cx),
        zLeftEdge: z.length > 0 && z.every((t) => t.cx < midX),
        zBottomToTop: z.length >= 2 && z.every((t, i, arr) => i === 0 || t.cy < arr[i - 1].cy),
      };
    });
    expect(heroAxes).toEqual({
      xCount: 9,
      yCount: 6,
      zCount: 6,
      xLeftToRight: true,
      yLeftToRight: true,
      zLeftEdge: true,
      zBottomToTop: true,
    });

    // Verify default pinned inspector displays locked v09 confirmatory Qwen2.5-3B 16K N=64 hero.
    const inspector = page.getByTestId('pareto3d-inspector');
    await expect(inspector).toContainText('CF-Count-Realloc (default)');
    await expect(page.locator('body')).not.toContainText(/\(Ours\)/i);
    await expect(
      page.locator('button[role="tab"][data-dataset="qwen2_5_3b_16k_confirm"]'),
    ).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('metric-comp')).toContainText('8.00x');
    await expect(page.getByTestId('metric-retr')).toContainText('71.9%');
    await expect(page.getByTestId('metric-agg')).toContainText('79.5%');
    await expect(page.getByTestId('metric-mem')).toContainText('72.0 MiB');
    await expect(page.getByTestId('metric-macro')).toContainText('68.7%');
    await expect(page.getByTestId('metric-ppl')).toContainText('PPL 7.97');
    await expect(page.getByTestId('method-explainer')).toContainText('KEEP_COUNT_REALLOC');
    await expect(page.getByTestId('method-references')).toContainText('Paper PDF · forthcoming');
    await expect(page.locator('body')).not.toContainText(/Context Folding 2\.0/i);

    // Default mode is Labels: Hover with ONLY Hero + Oracle visible at rest.
    const labelsBtn = page.getByTestId('toggle-labels');
    await expect(labelsBtn).toHaveAttribute('data-label-mode', 'hover');
    await expect(labelsBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(labelsBtn).toContainText('Hover');
    const restVisible = await visibleLabelIds(page);
    expect(restVisible.sort()).toEqual(['cf_count_realloc', 'full_kv']);

    // Cycle to Labels: All: default main-only confirmatory 16K shows 5 clean methods (Full KV + 2 main CF + 2 H2O-Q4).
    await labelsBtn.click();
    await expect(labelsBtn).toHaveAttribute('data-label-mode', 'all');
    await expect(labelsBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(labelsBtn).toContainText('All');
    await page.waitForTimeout(260);
    expect((await visibleLabelIds(page)).length).toBe(5);
    await assertNoOverlayClipping(page);

    // Open CF Variants menu, toggle all 4 extensions on -> all 9 methods render cleanly, then toggle back to Main only.
    const variantsBtn = page.getByTestId('toggle-cf-variants');
    await expect(variantsBtn).toContainText('CF Variants: Main');
    await variantsBtn.click();
    await expect(page.getByTestId('cf-variants-menu')).toBeVisible();
    await page.getByTestId('cf-variants-toggle-all').click();
    await expect(variantsBtn).toContainText('CF Variants: +4');
    await page.waitForTimeout(350);
    expect((await visibleLabelIds(page)).length).toBe(9);
    await assertNoOverlayClipping(page);
    await page.getByTestId('cf-variants-toggle-all').click();
    await expect(variantsBtn).toContainText('CF Variants: Main');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('cf-variants-menu')).toBeHidden();
    await page.waitForTimeout(300);
    expect((await visibleLabelIds(page)).length).toBe(5);

    // Clicking a floating 3D label (H2O-Q4 no replay) pins that method, opens the detail popover, and updates the inspector.
    const h2oLabel = page.locator('.p3d-label[data-point-id="h2o_q4_noreplay"]');
    await expect(h2oLabel).toBeVisible();
    await h2oLabel.click();
    await page.waitForTimeout(260);
    await expect(inspector).toContainText('H2O-Q4 (no replay)');
    await expect(page.getByTestId('method-explainer')).toContainText('H5 comparator');
    const h2oRef = page.locator(
      '[data-testid="method-references"] a[href="https://arxiv.org/abs/2306.14048"]',
    );
    await expect(h2oRef).toBeVisible();
    await expect(h2oRef).toHaveAttribute('target', '_blank');
    await expect(h2oRef).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(page.getByTestId('method-detail-popover')).toHaveAttribute('data-open', 'true');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('method-detail-popover')).toHaveAttribute('data-open', 'false');

    // Switch camera presets and check zero clipping on Side, Front & Top-Down views.
    await page.locator('button[data-preset="side"]').click();
    await expect(page.locator('button[data-preset="side"]')).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(700);
    await assertNoOverlayClipping(page);
    const sideAxes = await page.evaluate(() => {
      const frame = document.querySelector('[data-testid="pareto3d-frame"]')!;
      const fRect = frame.getBoundingClientRect();
      const midX = fRect.left + fRect.width / 2;
      const midY = fRect.top + fRect.height / 2;
      const ticks = Array.from(frame.querySelectorAll('.p3d-axis-tick'))
        .filter((el) => {
          const st = getComputedStyle(el);
          return st.display !== 'none' && Number(st.opacity) >= 0.1;
        })
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            axis: (el as HTMLElement).dataset.axis || '',
            val: Number(el.textContent?.trim()),
            cx: r.left + r.width / 2,
            cy: r.top + r.height / 2,
          };
        });
      const x = ticks.filter((t) => t.axis === 'x').sort((a, b) => a.val - b.val);
      const z = ticks.filter((t) => t.axis === 'z').sort((a, b) => a.val - b.val);
      return {
        xCount: x.length,
        zCount: z.length,
        allXBottom: x.length > 0 && x.every((t) => t.cy > midY),
        xLeftToRight: x.length >= 2 && x.every((t, i, arr) => i === 0 || t.cx > arr[i - 1].cx),
        allZLeft: z.length > 0 && z.every((t) => t.cx < midX),
        zBottomToTop: z.length >= 2 && z.every((t, i, arr) => i === 0 || t.cy < arr[i - 1].cy),
      };
    });
    expect(sideAxes).toEqual({
      xCount: 9,
      zCount: 6,
      allXBottom: true,
      xLeftToRight: true,
      allZLeft: true,
      zBottomToTop: true,
    });

    await page.locator('button[data-preset="front"]').click();
    await expect(page.locator('button[data-preset="front"]')).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(700);
    await assertNoOverlayClipping(page);

    // Pure wheel zoom in Front view keeps the viewing direction unchanged: Aggregation (z) ticks
    // remain on the left edge and Exact Retrieval (y) ticks remain along the bottom, with no
    // callout covering numeric ticks.
    await page.getByTestId('pareto3d-frame').scrollIntoViewIfNeeded();
    const frontFrameBox = (await page.getByTestId('pareto3d-frame').boundingBox())!;
    const readFrontTickLayout = () =>
      page.evaluate(() => {
        const frame = document.querySelector('[data-testid="pareto3d-frame"]')!;
        const fRect = frame.getBoundingClientRect();
        const midX = fRect.left + fRect.width / 2;
        const midY = fRect.top + fRect.height / 2;
        const visible = (sel: string) =>
          Array.from(frame.querySelectorAll(sel))
            .filter((el) => {
              const st = getComputedStyle(el);
              return st.display !== 'none' && Number(st.opacity) >= 0.1;
            })
            .map((el) => {
              const r = el.getBoundingClientRect();
              return {
                axis: (el as HTMLElement).dataset.axis || '',
                text: el.textContent?.trim() || '',
                left: r.left,
                top: r.top,
                right: r.right,
                bottom: r.bottom,
                cx: r.left + r.width / 2,
                cy: r.top + r.height / 2,
              };
            });
        const ticks = visible('.p3d-axis-tick');
        const labels = visible('.p3d-label');
        const zTicks = ticks.filter((t) => t.axis === 'z').sort((a, b) => Number(a.text) - Number(b.text));
        const yTicks = ticks.filter((t) => t.axis === 'y').sort((a, b) => Number(a.text) - Number(b.text));
        const overlaps = (a: { left: number; top: number; right: number; bottom: number }, b: { left: number; top: number; right: number; bottom: number }) =>
          a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
        const labelTickCollisions: string[] = [];
        for (const l of labels) {
          for (const t of ticks) {
            if (overlaps(l, t)) labelTickCollisions.push(`${l.text} <-> tick(${t.text})`);
          }
        }
        return {
          zCount: zTicks.length,
          yCount: yTicks.length,
          ySpan: yTicks.length >= 2 ? yTicks[yTicks.length - 1].cx - yTicks[0].cx : 0,
          allZLeft: zTicks.length > 0 && zTicks.every((t) => t.cx < midX),
          allYBottom: yTicks.length > 0 && yTicks.every((t) => t.cy > midY),
          yLeftToRight:
            yTicks.length >= 2 &&
            yTicks.every((t, idx, arr) => idx === 0 || t.cx > arr[idx - 1].cx),
          labelTickCollisions,
        };
      });

    const frontBeforeWheel = await readFrontTickLayout();
    expect(frontBeforeWheel).toEqual({
      zCount: expect.any(Number),
      yCount: expect.any(Number),
      ySpan: expect.any(Number),
      allZLeft: true,
      allYBottom: true,
      yLeftToRight: true,
      labelTickCollisions: [],
    });
    expect(frontBeforeWheel.zCount).toBeGreaterThanOrEqual(4);
    expect(frontBeforeWheel.yCount).toBeGreaterThanOrEqual(4);

    // Target an unobstructed point on the WebGL canvas (avoiding floating .p3d-label buttons).
    const frontCanvasX = frontFrameBox.x + 96;
    const frontCanvasY = frontFrameBox.y + frontFrameBox.height / 2;
    expect(
      await page.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.tagName,
        [frontCanvasX, frontCanvasY],
      ),
    ).toBe('CANVAS');
    await page.mouse.move(frontCanvasX, frontCanvasY);
    await page.mouse.wheel(0, -180);
    await page.waitForTimeout(300);
    await assertNoOverlayClipping(page);
    const frontAfterWheel = await readFrontTickLayout();
    expect(frontAfterWheel.ySpan).toBeGreaterThan(frontBeforeWheel.ySpan + 4);
    expect(frontAfterWheel.allZLeft).toBe(true);
    expect(frontAfterWheel.allYBottom).toBe(true);
    expect(frontAfterWheel.yLeftToRight).toBe(true);
    expect(frontAfterWheel.zCount).toBeGreaterThanOrEqual(4);
    expect(frontAfterWheel.yCount).toBeGreaterThanOrEqual(4);
    await page.mouse.wheel(0, 180);
    await page.waitForTimeout(250);

    // A small 6px drag in Front view keeps Aggregation on the left and Exact Retrieval on the bottom.
    await page.mouse.move(frontCanvasX, frontCanvasY);
    await page.mouse.down();
    await page.mouse.move(frontCanvasX + 6, frontCanvasY, { steps: 3 });
    await page.mouse.up();
    await page.waitForTimeout(250);
    await assertNoOverlayClipping(page);
    const frontAfterDrag = await readFrontTickLayout();
    expect(frontAfterDrag.allZLeft).toBe(true);
    expect(frontAfterDrag.allYBottom).toBe(true);
    expect(frontAfterDrag.yLeftToRight).toBe(true);
    expect(frontAfterDrag.zCount).toBeGreaterThanOrEqual(4);
    expect(frontAfterDrag.yCount).toBeGreaterThanOrEqual(4);

    await page.locator('button[data-preset="top"]').click();
    await expect(page.locator('button[data-preset="top"]')).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(700);
    await page.getByTestId('pareto3d-frame').scrollIntoViewIfNeeded();
    await assertNoOverlayClipping(page);

    // Top-Down keeps KV Compression (x) 1->9 along bottom and Exact Retrieval (y) 0->100
    // bottom-to-top on the left edge; wheel zoom changes projected scale while preserving
    // those axes, and a small 6px drag never flips the Retrieval axis off the left edge.
    const readTopTickLayout = () =>
      page.evaluate(() => {
        const frame = document.querySelector('[data-testid="pareto3d-frame"]')!;
        const fRect = frame.getBoundingClientRect();
        const midX = fRect.left + fRect.width / 2;
        const midY = fRect.top + fRect.height / 2;
        const ticks = Array.from(frame.querySelectorAll('.p3d-axis-tick'))
          .filter((el) => {
            const st = getComputedStyle(el);
            return st.display !== 'none' && Number(st.opacity) >= 0.1;
          })
          .map((el) => {
            const r = el.getBoundingClientRect();
            return {
              axis: (el as HTMLElement).dataset.axis || '',
              val: Number(el.textContent?.trim()),
              cx: r.left + r.width / 2,
              cy: r.top + r.height / 2,
            };
          });
        const x = ticks.filter((t) => t.axis === 'x').sort((a, b) => a.val - b.val);
        const y = ticks.filter((t) => t.axis === 'y').sort((a, b) => a.val - b.val);
        return {
          xCount: x.length,
          yCount: y.length,
          xSpan: x.length >= 2 ? x[x.length - 1].cx - x[0].cx : 0,
          ySpan: y.length >= 2 ? y[0].cy - y[y.length - 1].cy : 0,
          allXBottom: x.length > 0 && x.every((t) => t.cy > midY),
          xLeftToRight: x.length >= 2 && x.every((t, i, arr) => i === 0 || t.cx > arr[i - 1].cx),
          allYLeft: y.length > 0 && y.every((t) => t.cx < midX),
          yBottomToTop: y.length >= 2 && y.every((t, i, arr) => i === 0 || t.cy < arr[i - 1].cy),
        };
      });
    const topBeforeWheel = await readTopTickLayout();
    expect(topBeforeWheel).toEqual({
      xCount: 9,
      yCount: 6,
      xSpan: expect.any(Number),
      ySpan: expect.any(Number),
      allXBottom: true,
      xLeftToRight: true,
      allYLeft: true,
      yBottomToTop: true,
    });
    const topFrameBox = (await page.getByTestId('pareto3d-frame').boundingBox())!;
    const topCanvasX = topFrameBox.x + 96;
    const topCanvasY = topFrameBox.y + topFrameBox.height / 2;
    expect(
      await page.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.tagName,
        [topCanvasX, topCanvasY],
      ),
    ).toBe('CANVAS');
    await page.mouse.move(topCanvasX, topCanvasY);
    await page.mouse.wheel(0, -180);
    await page.waitForTimeout(300);
    await assertNoOverlayClipping(page);
    const topAfterWheel = await readTopTickLayout();
    expect(topAfterWheel.xSpan).toBeGreaterThan(topBeforeWheel.xSpan + 4);
    expect(topAfterWheel.ySpan).toBeGreaterThan(topBeforeWheel.ySpan + 4);
    expect(topAfterWheel.allXBottom).toBe(true);
    expect(topAfterWheel.xLeftToRight).toBe(true);
    expect(topAfterWheel.allYLeft).toBe(true);
    expect(topAfterWheel.yBottomToTop).toBe(true);
    await page.mouse.wheel(0, 180);
    await page.waitForTimeout(250);

    // Small 6px drag in Top-Down keeps Exact Retrieval anchored on the left edge.
    await page.mouse.move(topCanvasX, topCanvasY);
    await page.mouse.down();
    await page.mouse.move(topCanvasX + 6, topCanvasY, { steps: 3 });
    await page.mouse.up();
    await page.waitForTimeout(250);
    await assertNoOverlayClipping(page);
    const topAfterDrag = await readTopTickLayout();
    expect(topAfterDrag.allXBottom).toBe(true);
    expect(topAfterDrag.xLeftToRight).toBe(true);
    expect(topAfterDrag.allYLeft).toBe(true);
    expect(topAfterDrag.yBottomToTop).toBe(true);
    expect(topAfterDrag.yCount).toBe(6);

    await page.locator('button[data-preset="hero"]').click();
    await page.waitForTimeout(650);

    // Volume toggle is removed; verify toolbar only exposes presets + Labels, Orbit, Reset.
    await expect(page.getByTestId('toggle-dominated-volume')).toHaveCount(0);
    await expect(page.getByTestId('toggle-auto-orbit')).toBeVisible();

    // Cycle Labels: All -> Labels: Off and verify callouts + leaders hide cleanly,
    // then Reset restores default Labels: Hover (2 anchor labels).
    await expect(labelsBtn).toHaveAttribute('data-label-mode', 'all');
    await labelsBtn.click();
    await expect(labelsBtn).toHaveAttribute('data-label-mode', 'off');
    await expect(labelsBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(labelsBtn).toContainText('Off');
    await page.waitForTimeout(450);
    const hiddenCheck = await page.evaluate(() => {
      const labels = Array.from(document.querySelectorAll('.p3d-label'));
      const leaders = Array.from(document.querySelectorAll('.p3d-leaders line'));
      return {
        visibleLabels: labels.filter((el) => Number(getComputedStyle(el).opacity) > 0.05).length,
        visibleLeaders: leaders.filter((el) => Number(el.getAttribute('opacity') || '0') > 0.05).length,
        allAriaHidden: labels.every((el) => el.getAttribute('aria-hidden') === 'true'),
      };
    });
    expect(hiddenCheck).toEqual({
      visibleLabels: 0,
      visibleLeaders: 0,
      allAriaHidden: true,
    });
    // Cycling once more returns to Labels: Hover.
    await labelsBtn.click();
    await expect(labelsBtn).toHaveAttribute('data-label-mode', 'hover');
    await expect(labelsBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(labelsBtn).toContainText('Hover');
    // Reset restores default Labels: Hover with ONLY Hero + Oracle visible.
    await page.getByTestId('reset-view').click();
    await expect(labelsBtn).toHaveAttribute('data-label-mode', 'hover');
    await expect(labelsBtn).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(450);
    expect((await visibleLabelIds(page)).sort()).toEqual(['cf_count_realloc', 'full_kv']);
    await assertNoOverlayClipping(page);

    // Select Full KV via inspector dropdown and verify model-specific Hugging Face link updates across datasets.
    await page.getByLabel('Inspect method').selectOption('full_kv');
    await page.waitForTimeout(260);
    await expect(inspector).toContainText('Full KV (100% BF16)');
    await expect(page.getByTestId('metric-comp')).toContainText('1.00x');
    await expect(page.getByTestId('metric-mem')).toContainText('576.0 MiB');
    await expect(
      page.locator(
        '[data-testid="method-references"] a[href="https://huggingface.co/Qwen/Qwen2.5-3B-Instruct"]',
      ),
    ).toBeVisible();

    // Switch to confirmatory Qwen2.5-3B 4K N=64 and SmolLM2-1.7B 4K N=64 tabs cleanly.
    const qwen4kConfirmTab = page.locator('button[role="tab"][data-dataset="qwen2_5_3b_4k_confirm"]');
    await qwen4kConfirmTab.click();
    await expect(qwen4kConfirmTab).toHaveAttribute('aria-selected', 'true');
    await page.waitForTimeout(450);
    await expect(page.getByTestId('metric-mem')).toContainText('144.0 MiB');
    const smol4kConfirmTab = page.locator('button[role="tab"][data-dataset="smollm2_1_7b_4k_confirm"]');
    await smol4kConfirmTab.click();
    await expect(smol4kConfirmTab).toHaveAttribute('aria-selected', 'true');
    await page.waitForTimeout(450);
    await expect(
      page.locator(
        '[data-testid="method-references"] a[href="https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct"]',
      ),
    ).toBeVisible();

    // Switch to sealed CF2 Qwen2.5-3B (16K) tab and verify 8.19x metrics + KVMerger arXiv link.
    const qwen3b16kTab = page.locator('button[role="tab"][data-dataset="qwen2_5_3b_16k"]');
    await qwen3b16kTab.click();
    await expect(qwen3b16kTab).toHaveAttribute('aria-selected', 'true');
    await page.waitForTimeout(850);
    await expect(page.getByTestId('metric-mem')).toContainText('576.5 MiB');
    await page.getByLabel('Inspect method').selectOption('cf2_c2b_unified');
    await page.waitForTimeout(260);
    await expect(page.getByTestId('metric-comp')).toContainText('8.19x');
    await expect(page.getByTestId('metric-retr')).toContainText('79.2%');
    await expect(page.getByTestId('metric-agg')).toContainText('76.1%');
    await expect(page.getByTestId('metric-macro')).toContainText('64.9%');
    await expect(page.getByTestId('metric-ppl')).toContainText('PPL 12.71');
    await page.getByLabel('Inspect method').selectOption('kvmerger_cosine');
    await page.waitForTimeout(260);
    await expect(
      page.locator('[data-testid="method-references"] a[href="https://arxiv.org/abs/2407.08454"]'),
    ).toBeVisible();
    await assertNoOverlayClipping(page);

    // Switch to Qwen2.5-7B (4K, 8K, 16K) sealed tabs and verify CFv1 scaling metrics.
    const qwen7bTab = page.locator('button[role="tab"][data-dataset="qwen2_5_7b"]');
    await qwen7bTab.click();
    await expect(qwen7bTab).toHaveAttribute('aria-selected', 'true');
    await page.waitForTimeout(850);
    await expect(inspector).toContainText('CFv1');
    await expect(page.getByTestId('metric-comp')).toContainText('7.37x');
    await expect(page.getByTestId('metric-agg')).toContainText('77.2%');
    await assertNoOverlayClipping(page);

    const qwen7b16kTab = page.locator('button[role="tab"][data-dataset="qwen2_5_7b_16k"]');
    await qwen7b16kTab.click();
    await expect(qwen7b16kTab).toHaveAttribute('aria-selected', 'true');
    await page.waitForTimeout(850);
    await expect(page.getByTestId('metric-comp')).toContainText('8.28x');
    await expect(page.getByTestId('metric-mem')).toContainText('108.4 MiB');
    await assertNoOverlayClipping(page);

    const qwen7b8kTab = page.locator('button[role="tab"][data-dataset="qwen2_5_7b_8k"]');
    await qwen7b8kTab.click();
    await expect(qwen7b8kTab).toHaveAttribute('aria-selected', 'true');
    await page.waitForTimeout(850);
    await expect(page.getByTestId('metric-comp')).toContainText('8.62x');
    await expect(page.getByTestId('metric-agg')).toContainText('51.7%');
    await assertNoOverlayClipping(page);

    // Switch to SmolLM2-1.7B (4K) cleanly and verify HF link on Full KV.
    const smolTab = page.locator('button[role="tab"][data-dataset="smollm2_1_7b"]');
    await smolTab.click();
    await expect(smolTab).toHaveAttribute('aria-selected', 'true');
    await page.waitForTimeout(300);
    await expect(page.getByTestId('metric-comp')).toContainText('7.80x');
    await expect(page.getByTestId('metric-mem')).toContainText('99.1 MiB');
    await page.getByLabel('Inspect method').selectOption('full_kv');
    await page.waitForTimeout(260);
    await expect(
      page.locator(
        '[data-testid="method-references"] a[href="https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct"]',
      ),
    ).toBeVisible();

    // Tabbed Confirmatory N=64 specimen ledger: 100% locked 18/18 shards, click + keyboard switching, zero TBD badges, honest tie on SmolLM2.
    const confirmatory = page.getByTestId('confirmatory-results');
    await expect(confirmatory).toBeHidden();
    await page.getByTestId('confirmatory-disclosure-toggle').press('Enter');
    await expect(confirmatory).toBeVisible();
    await expect(confirmatory.locator('.paper-tbd-badge')).toHaveCount(0);
    const ledgerTabs = confirmatory.locator('[role="tab"]');
    await expect(ledgerTabs).toHaveCount(4);
    await expect(ledgerTabs.nth(0)).toHaveAttribute('aria-selected', 'true');
    await expect(confirmatory.locator('.paper-table[data-v09-table="qwen2_5_3b_4k"]')).toBeVisible();
    await expect(confirmatory.locator('.paper-table[data-v09-table="qwen2_5_3b_4k"]')).toContainText('0.788');
    await expect(confirmatory.locator('.paper-table[data-v09-table="qwen2_5_3b_4k"]')).toContainText('0.736');
    await expect(confirmatory.locator('.paper-table[data-v09-table="qwen2_5_3b_4k"]')).toContainText('7.37');
    await expect(confirmatory.locator('.paper-table[data-v09-table="qwen2_5_3b_16k_core"]')).toBeHidden();

    // Switch via click to locked 16K Core tab: verify H1, H4, H5 locked rows
    await ledgerTabs.nth(1).click();
    await expect(ledgerTabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    const core16kTable = confirmatory.locator('.paper-table[data-v09-table="qwen2_5_3b_16k_core"]');
    await expect(core16kTable).toBeVisible();
    await expect(core16kTable).toHaveAttribute('data-provisional', 'false');
    await expect(core16kTable).toContainText('0.843');
    await expect(core16kTable).toContainText('0.728');
    await expect(core16kTable).toContainText('0.687');
    await expect(core16kTable.locator('tr[data-v09-row="cf_count_realloc_nr"]')).toContainText('0.547');
    await expect(core16kTable.locator('tr[data-v09-row="cf_count_realloc_nr"]')).toContainText('H5');
    await expect(core16kTable.locator('tr[data-v09-row="cf_count_realloc"]')).toHaveClass(/is-hero-row/);

    // Keyboard ArrowRight to locked 16K RULER-6 tab: verify CF-Witness+Val 0.531 (S4) and CF-Count-Realloc 0.503 (H6)
    await ledgerTabs.nth(1).press('ArrowRight');
    await expect(ledgerTabs.nth(2)).toHaveAttribute('aria-selected', 'true');
    const ruler16kTable = confirmatory.locator('.paper-table[data-v09-table="qwen2_5_3b_16k_ruler6"]');
    await expect(ruler16kTable).toBeVisible();
    await expect(ruler16kTable).toHaveAttribute('data-provisional', 'false');
    await expect(ruler16kTable).toContainText('0.531');
    await expect(ruler16kTable).toContainText('0.503');
    await expect(ruler16kTable).toContainText('+13.24 pp');
    await expect(ruler16kTable.locator('tr[data-v09-row="cf_witness_val"]')).toHaveClass(/is-hero-row/);

    // Keyboard End to SmolLM2-1.7B-Instruct 4K Core honest-tie tab (zero hero row), then Home back to 4K Core
    await ledgerTabs.nth(2).press('End');
    await expect(ledgerTabs.nth(3)).toHaveAttribute('aria-selected', 'true');
    const smolTable = confirmatory.locator('.paper-table[data-v09-table="smollm2_1_7b_4k"]');
    await expect(smolTable).toBeVisible();
    await expect(smolTable).toContainText('0.591');
    await expect(smolTable).toContainText('0.572');
    await expect(smolTable).toContainText('7.77');
    await expect(smolTable.locator('tr.is-hero-row')).toHaveCount(0);

    await ledgerTabs.nth(3).press('Home');
    await expect(ledgerTabs.nth(0)).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('core-vs-ruler-callout')).toContainText('CF-Witness+Val');
    await expect(page.getByTestId('core-vs-ruler-callout')).toContainText('-1.32 pp');
    await expect(page.getByTestId('core-vs-ruler-callout')).toContainText('+4.09 pp');

    // Keep the matched waves visible while folding setup and caveats into the plate.
    const prodStudy = page.getByTestId('production-case-study');
    await expect(prodStudy).toBeVisible();
    await expect(prodStudy.locator('.paper-tbd-badge')).toHaveCount(0);
    const servingIntro = prodStudy.locator('.paper-section-head');
    await expect(servingIntro).toContainText('6.4x');
    await expect(servingIntro).toContainText('CF-ERNIE-Unified in our fork of KindlingAI’s gr8');
    await expect(servingIntro).toContainText('+39.0% at 15K, +19.9% at 32K and +22.7% at 64K');
    await expect(servingIntro).toContainText('3/4 needles at 32K C=4 vs 2/4');
    await expect(prodStudy).not.toContainText(/Free RAM|MemAvailable|21\.39 GiB|21\.11 to 21\.39 GiB/i);
    await expect(prodStudy.getByTestId('ernie-zone-table4')).toBeVisible();
    await expect(
      prodStudy.locator('.paper-table[data-v09-table="ernie_table4_refresh"] thead th').last(),
    ).toHaveText('Needles');
    await expect(prodStudy.getByTestId('ernie-zone-architecture')).toBeHidden();
    const notes = prodStudy.locator('.paper-digest-full');
    await expect(notes).toBeHidden();
    await prodStudy.getByTestId('serving-disclosure-toggle').click();
    await expect(notes).toBeVisible();
    await expect(prodStudy.getByTestId('ernie-zone-architecture')).toBeVisible();
    await expect(prodStudy.getByTestId('ernie-zone-probes')).toBeVisible();
    await expect(notes).toContainText('v2_calib=0');
    await expect(notes).toContainText('4-6%');
    await expect(notes).toContainText('E2E unranked');
    await expect(prodStudy.getByTestId('ernie-zone-architecture')).toContainText('ea91082');
    await expect(prodStudy.getByTestId('ernie-zone-architecture')).toContainText('S=16 · CAP=262K');
    await expect(prodStudy.getByTestId('ernie-zone-architecture')).toContainText('128K tokens');
    await expect(prodStudy.getByTestId('ernie-zone-probes')).toContainText('Short suite recall');
    await expect(prodStudy.getByTestId('ernie-zone-probes')).toContainText('30/30 (100%)');
    await expect(prodStudy.getByTestId('ernie-zone-table4')).toContainText('187.00');
    await expect(prodStudy.getByTestId('ernie-zone-table4')).toContainText('57.51');
    await expect(prodStudy.getByTestId('ernie-zone-table4')).toContainText('7.35');
    await expect(
      prodStudy.locator('a[href="https://huggingface.co/baidu/ERNIE-5.5-Flash-Preview"]').first(),
    ).toBeVisible();
    await expect(
      prodStudy.locator('.paper-table[data-v09-table="ernie_table4_refresh"] tbody tr'),
    ).toHaveCount(3);

    // Interactive 3-Stage Mechanism Visual switches stages and phase/replay comparison toggles cleanly.
    const mech = page.getByTestId('mechanism-diagram');
    await expect(mech).toBeVisible();
    await mech.locator('button[data-stage="phase-readout"]').click();
    await expect(mech).toContainText('quenched Fenton-Wilkinson');
    await expect(mech).toContainText('ILLUSTRATIVE BAND RETENTION');
    await mech.getByTestId('phase-mode-naive').click();
    await expect(mech).toContainText('Naive average cancels opposite phases');
    await mech.locator('button[data-stage="atoms-replay"]').click();
    await expect(mech).toContainText('Counts balance');
    await mech.getByTestId('replay-mode-off').click();
    await expect(mech).toContainText('Toggle Query Replay On');

    // Concept Guide tabs switch cleanly across all 4 v09 topics (click + keyboard ArrowRight).
    const guide = page.getByTestId('concept-guide');
    await expect(guide).toBeHidden();
    await page.getByTestId('guide-disclosure-toggle').click();
    await expect(guide).toBeVisible();
    const guideTabs = guide.locator('[role="tab"]');
    await expect(guideTabs).toHaveCount(4);
    await expect(guide.locator('[role="tabpanel"]:not([hidden])')).toContainText('6.4x logit MAE');

    await guideTabs.nth(1).click();
    await expect(guideTabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(guide.locator('[role="tabpanel"]:not([hidden])')).toContainText('88.8%');

    await guideTabs.nth(1).press('ArrowRight');
    await expect(guideTabs.nth(2)).toHaveAttribute('aria-selected', 'true');
    await expect(guide.locator('[role="tabpanel"]:not([hidden])')).toContainText('K <= M - P - U');

    await guideTabs.nth(3).click();
    await expect(guideTabs.nth(3)).toHaveAttribute('aria-selected', 'true');
    await expect(guide.locator('[role="tabpanel"]:not([hidden])')).toContainText('30/30 (100%)');

    // Footer shows StudioButton links (icon-only < Back to Papers + JJH DIGITAL >) alongside click-to-reveal Email.
    const footerBack = page.locator('.paper-footer a.studio-btn[href="/papers"]');
    const footerHome = page.locator('.paper-footer a.studio-btn[href="/"]');
    await expect(footerBack).toBeVisible();
    await expect(footerBack).toHaveAttribute('aria-label', 'Back to Papers');
    await expect(footerBack).toHaveClass(/studio-btn-icon/);
    await expect(footerHome).toBeVisible();
    await expect(footerHome).toContainText('JJH DIGITAL');

    const footerEmail = page.locator('.paper-footer button.homepage-email-button');
    await expect(footerEmail).toHaveAttribute('data-variant', 'click-reveal');
    await footerEmail.click();
    await expect(footerEmail).toHaveAttribute('data-expanded', 'true');
    await expect(footerEmail).toHaveAttribute('data-copied', 'true');
    await expect(page.locator('.paper-footer .email-feedback')).toHaveText('Copied to clipboard');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('jake@jjhdigital.com');
    await expect(page).toHaveURL(/\/papers\/context-folding$/);

    // Verify all controls, disclosure toggle, and reference links meet >= 44px touch target height.
    const smallButtons = await page.evaluate(() => {
      const buttons = Array.from(
        document.querySelectorAll(
          '.specimen-btn, .specimen-paper-btn, .paper-nav a, .paper-footer a.studio-btn, [data-paper-disclosure] > summary, .concept-guide-tab, .confirmatory-ledger-tab, .specimen-ref-link, .paper-protocol-link',
        ),
      );
      return buttons
        .filter((el) => el.getBoundingClientRect().height < 43.5)
        .map((el) => `${el.textContent?.trim()}: ${Math.round(el.getBoundingClientRect().height)}px`);
    });
    expect(smallButtons).toEqual([]);
    expect(errors).toEqual([]);
  });

  for (const vp of [
    { name: '320x568', width: 320, height: 568 },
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

      await page.getByTestId('confirmatory-disclosure-toggle').click();
      await page.getByTestId('guide-disclosure-toggle').click();
      await page.getByTestId('serving-disclosure-toggle').click();

      // The sheet clips decorative bleeds. Check the actual text columns as well.
      const spills = await page.locator('.paper-highlights > div, .paper-columns > *').evaluateAll(
        (nodes) => nodes.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent),
      );
      expect(spills).toEqual([]);

      // Select CF-Count-Realloc (no replay) on default confirmatory 16K N=64 and verify strict containment.
      await page.getByLabel('Inspect method').selectOption('cf_count_realloc_noreplay');
      await page.waitForTimeout(260);
      await expect(page.getByTestId('pareto3d-inspector')).toContainText('CF-Count-Realloc (no replay)');
      await expect(page.getByTestId('metric-agg')).toContainText('84.4%');
      await assertNoOverlayClipping(page);

      // Verify all mobile tab rails are bounded to viewport width and actually scroll horizontally,
      // and the sticky first column pins method names inside the N=64 ledger table on phones.
      const scrollCheck = await page.evaluate(() => {
        const rails = [
          '.specimen-datasets',
          '.confirmatory-ledger-tablist',
          '.mechanism-tablist',
          '.concept-guide-tablist',
        ];
        return rails.map((sel) => {
          const el = document.querySelector(sel) as HTMLElement | null;
          if (!el) return { sel, missing: true };
          const before = el.scrollLeft;
          el.scrollLeft = 180;
          const after = el.scrollLeft;
          el.scrollLeft = 0;
          return {
            sel,
            bounded: el.clientWidth <= window.innerWidth,
            overflows: el.scrollWidth > el.clientWidth,
            scrolled: after > before,
          };
        });
      });
      for (const r of scrollCheck) {
        expect(r).toEqual({ sel: r.sel, bounded: true, overflows: true, scrolled: true });
      }
      const stickyFirstCol = await page.evaluate(() => {
        const td = document.querySelector(
          '.paper-table-sticky[data-v09-table="qwen2_5_3b_4k"] tbody td:first-child',
        ) as HTMLElement | null;
        return td ? getComputedStyle(td).position : '';
      });
      expect(stickyFirstCol).toBe('sticky');

      // Verify vertical touch scroll is not trapped by OrbitControls on mobile, and iOS
      // address-bar viewport height shifts do not resize the 3D frame or clear the WebGL buffer.
      const touchAction = await page.evaluate(() => {
        const canvas = document.querySelector('[data-testid="pareto3d-frame"] canvas') as HTMLCanvasElement | null;
        return canvas ? getComputedStyle(canvas).touchAction : '';
      });
      expect(touchAction).toBe('pan-y');

      const stableBefore = await page.evaluate(() => {
        const frame = document.querySelector('[data-testid="pareto3d-frame"]') as HTMLElement;
        const canvas = frame.querySelector('canvas') as HTMLCanvasElement;
        return {
          h: Math.round(frame.getBoundingClientRect().height),
          cw: canvas.width,
          ch: canvas.height,
        };
      });
      for (const h of [vp.height - 84, vp.height - 40, vp.height]) {
        await page.setViewportSize({ width: vp.width, height: h });
        await page.waitForTimeout(60);
        const snap = await page.evaluate(() => {
          const frame = document.querySelector('[data-testid="pareto3d-frame"]') as HTMLElement;
          const canvas = frame.querySelector('canvas') as HTMLCanvasElement;
          return {
            h: Math.round(frame.getBoundingClientRect().height),
            cw: canvas.width,
            ch: canvas.height,
          };
        });
        expect(snap).toEqual(stableBefore);
      }

      // Switch to archived v05 CF2 3B 16K on mobile and verify zero clipping or horizontal overflow.
      await page.locator('button[role="tab"][data-dataset="qwen2_5_3b_16k"]').click();
      await page.getByTestId('pareto3d-frame').scrollIntoViewIfNeeded();
      await page.waitForTimeout(850);
      await page.getByLabel('Inspect method').selectOption('sparse_only');
      await page.waitForTimeout(260);
      await expect(page.getByTestId('pareto3d-inspector')).toContainText('Atomic Spans Only (P1)');
      await expect(page.getByTestId('metric-agg')).toContainText('22.8%');
      await page.getByLabel('Inspect method').selectOption('cf2_c2b_unified');
      await page.waitForTimeout(260);
      await expect(page.getByTestId('metric-agg')).toContainText('76.1%');
      await assertNoOverlayClipping(page);
      expect(errors).toEqual([]);
    });
  }

  test('shows the 3D Pareto frontier tooltip on hover, click, and keyboard, strictly inside the frame at 1440x900', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/papers/context-folding');
    const frame = page.getByTestId('pareto3d-frame');
    await expect(frame.locator('canvas')).toBeVisible({ timeout: 10_000 });
    await frame.scrollIntoViewIfNeeded();

    const tip = frame.locator('.p3d-frontier-tip');
    const handle = frame.locator('.p3d-frontier-handle');
    await expect(tip).toBeHidden();
    expect((await readFrontierTip(page)).open).toBe(false);

    // Hovering the ridge on the canvas (not a label, not the handle) opens the plate.
    const ridgePoint = await activateRidge(page, 'hover');
    await expect(tip).toBeVisible();
    let snap = await readFrontierTip(page);
    expectFrontierCopy(snap.text);
    expect(snap.insideFrame).toBe(true);
    expect(snap.horizontalOverflow).toBe(false);
    await expect(frame.locator('.p3d-canvas-wrap')).toHaveClass(/p3d-hovering/);
    // The ridge is not a method: the inspector stays on the pinned hero.
    await expect(page.getByTestId('pareto3d-inspector')).toContainText('CF-Count-Realloc (default)');
    await expect(page.getByTestId('metric-comp')).toContainText('8.00x');

    // Leaving the ridge closes it again.
    await page.mouse.move(ridgePoint.x, (await frame.boundingBox())!.y + 6);
    await expect(tip).toBeHidden();

    // Pillars keep hit-test priority: a method callout still hovers that method, not the ridge.
    await frame.locator('.p3d-label[data-point-id="full_kv"]').hover();
    await expect(page.getByTestId('pareto3d-inspector')).toContainText('Full KV (100% BF16)');
    await expect(tip).toBeHidden();

    // A click pins the plate so it survives the pointer leaving; Escape dismisses it.
    await page.mouse.move(ridgePoint.x, ridgePoint.y);
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(ridgePoint.x, (await frame.boundingBox())!.y + 6);
    await page.waitForTimeout(200);
    await expect(tip).toBeVisible();
    await expect(handle).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(tip).toBeHidden();
    await expect(handle).toHaveAttribute('aria-expanded', 'false');

    // Keyboard: the ridge handle is a real button that opens the same plate.
    await expect(handle).toHaveAttribute('aria-label', /3D Pareto frontier, 3 non-dominated methods/);
    await handle.focus();
    await page.keyboard.press('Enter');
    await expect(tip).toBeVisible();
    await expect(handle).toHaveAttribute('aria-expanded', 'true');
    snap = await readFrontierTip(page);
    expectFrontierCopy(snap.text);
    expect(snap.insideFrame).toBe(true);

    // The plate stays inside the frame from every camera preset and on dark paper.
    for (const preset of ['top', 'side', 'front', 'hero']) {
      await page.locator(`button[data-preset="${preset}"]`).focus();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(700);
      await handle.focus();
      await page.keyboard.press('Enter');
      await expect(tip).toBeVisible();
      snap = await readFrontierTip(page);
      expect(snap.insideFrame, `Tooltip left the frame in ${preset} view`).toBe(true);
      await page.keyboard.press('Escape');
      await expect(tip).toBeHidden();
    }

    // Switching benchmark rebuilds the ridge and its copy; nothing stays pinned.
    await handle.focus();
    await page.keyboard.press('Enter');
    await expect(tip).toBeVisible();
    await page.locator('button[role="tab"][data-dataset="qwen2_5_7b"]').click();
    await expect(tip).toBeHidden();
    await page.waitForTimeout(1000);
    await activateRidge(page, 'hover');
    snap = await readFrontierTip(page);
    expect(snap.text).toContain('2 non-dominated methods');
    expect(snap.text).toContain('Full KV (Oracle) to CFv1 Compression +6.37x');
    expect(snap.insideFrame).toBe(true);

    await expect(page.locator('body')).not.toContainText(/[\u2013\u2014]/);
    expect(errors).toEqual([]);
  });

  test.describe('frontier tooltip on touch', () => {
    test.use({ hasTouch: true });

    for (const vp of [
      { name: '390x844', width: 390, height: 844 },
      { name: '375x667', width: 375, height: 667 },
    ]) {
      test(`pins the 3D Pareto frontier tooltip on tap, strictly inside the frame with zero horizontal overflow at ${vp.name}`, async ({
        page,
      }) => {
        const errors: string[] = [];
        page.on('pageerror', (err) => errors.push(err.message));
        page.on('console', (msg) => {
          if (msg.type() === 'error') errors.push(msg.text());
        });

        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto('/papers/context-folding');
        const frame = page.getByTestId('pareto3d-frame');
        await expect(frame.locator('canvas')).toBeVisible({ timeout: 10_000 });
        await frame.scrollIntoViewIfNeeded();

        const tip = frame.locator('.p3d-frontier-tip');
        const handle = frame.locator('.p3d-frontier-handle');
        await expect(tip).toBeHidden();

        // Tapping the ridge itself pins the plate.
        await activateRidge(page, 'tap');
        await expect(tip).toBeVisible();
        let snap = await readFrontierTip(page);
        expectFrontierCopy(snap.text);
        expect(snap.insideFrame).toBe(true);
        expect(snap.horizontalOverflow).toBe(false);
        await assertNoOverlayClipping(page);

        // Tapping empty paper elsewhere in the stage dismisses it.
        const box = (await frame.boundingBox())!;
        await page.touchscreen.tap(box.x + 12, box.y + box.height - 12);
        await expect(tip).toBeHidden();

        // The ridge handle opens the same plate; on coarse pointers it is a 44px target.
        const target = await handle.evaluate((el) => {
          const inset = parseFloat(getComputedStyle(el, '::after').top);
          return {
            coarse: window.matchMedia('(pointer: coarse)').matches,
            size: el.getBoundingClientRect().height - inset * 2,
          };
        });
        expect(target.size).toBeGreaterThanOrEqual(target.coarse ? 44 : 28);
        await handle.tap();
        await expect(tip).toBeVisible();
        await expect(handle).toHaveAttribute('aria-expanded', 'true');
        snap = await readFrontierTip(page);
        expect(snap.insideFrame).toBe(true);
        expect(snap.horizontalOverflow).toBe(false);

        // Tapping outside the stage dismisses it too; cycle labels back to hover.
        await page.getByTestId('toggle-labels').tap();
        await expect(tip).toBeHidden();
        await page.getByTestId('toggle-labels').tap();
        await page.getByTestId('toggle-labels').tap();

        // Sealed 16K frontier: the plate still fits the phone frame with its three methods.
        await page.locator('button[role="tab"][data-dataset="qwen2_5_3b_16k"]').tap();
        await page.waitForTimeout(1000);
        await handle.tap();
        await expect(tip).toBeVisible();
        snap = await readFrontierTip(page);
        expect(snap.text).toContain('Full KV (Oracle) to CFv2 Unified Compression +7.19x');
        expect(snap.text).toContain('Atomic Spans (P1) 8.20x');
        expect(snap.insideFrame).toBe(true);
        expect(snap.horizontalOverflow).toBe(false);
        expect(errors).toEqual([]);
      });
    }
  });

  test('honors prefers-reduced-motion: reduce with immediate settle', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/papers/context-folding');
    await expect(page.locator('[data-testid="pareto3d-frame"] canvas')).toBeVisible({ timeout: 10_000 });
    await page.getByLabel('Inspect method').selectOption('h2o_q4_noreplay');
    // Immediately settled without decode frames.
    await expect(page.getByTestId('metric-comp')).toContainText('8.00x');
    await expect(page.getByTestId('metric-ppl')).toContainText('PPL 7.92');

    // The frontier ridge is fully drawn at once, and its plate opens without a fade.
    const handle = page.locator('.p3d-frontier-handle');
    await expect(handle).toHaveCSS('opacity', '1');
    await handle.focus();
    await page.keyboard.press('Enter');
    const tip = page.locator('.p3d-frontier-tip');
    await expect(tip).toBeVisible();
    await expect(tip).toHaveCSS('transition-duration', '0s');
    await expect(tip).toContainText('3D Pareto Frontier');

    // Floating labels and the inline detail popover also honor reduced motion (0s transitions).
    const heroLabel = page.locator('.p3d-label[data-point-id="cf_count_realloc"]');
    await expect(heroLabel).toHaveCSS('transition-duration', '0s');
    await heroLabel.click();
    const pop = page.getByTestId('method-detail-popover');
    await expect(pop).toHaveAttribute('data-open', 'true');
    await expect(pop).toHaveCSS('transition-duration', '0s');
  });

  test('reveals non-anchor labels on 3D pillar hover, holds >=3s after hover-out with label-hover pause, fades cleanly with zero idle rAF burn, and distinguishes node vs label clicks at 1440x900', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/papers/context-folding');
    const frame = page.getByTestId('pareto3d-frame');
    await expect(frame.locator('canvas')).toBeVisible({ timeout: 10_000 });
    await frame.scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);

    // 1. Default Hover mode: ONLY Hero + Oracle visible at rest.
    const labelsBtn = page.getByTestId('toggle-labels');
    await expect(labelsBtn).toHaveAttribute('data-label-mode', 'hover');
    expect((await visibleLabelIds(page)).sort()).toEqual(['cf_count_realloc', 'full_kv']);

    const fBox = (await frame.boundingBox())!;
    const emptyX = fBox.x + 16;
    const emptyY = fBox.y + 16;

    // 2. Hover a non-anchor 3D pillar (h2o_q4_noreplay) -> reveals its floating label immediately.
    const targetPt = await pillarClientPoint(page, 'h2o_q4_noreplay');
    expect(targetPt.hitTag).toBe('CANVAS');
    await page.mouse.move(targetPt.x, targetPt.y);
    await page.waitForTimeout(220);

    const targetLabel = frame.locator('.p3d-label[data-point-id="h2o_q4_noreplay"]');
    await expect(targetLabel).toHaveAttribute('data-shown', 'true');
    await expect(targetLabel).toHaveCSS('opacity', '1');
    expect((await visibleLabelIds(page)).sort()).toEqual([
      'cf_count_realloc',
      'full_kv',
      'h2o_q4_noreplay',
    ]);
    await assertNoOverlayClipping(page);

    // 3. Move pointer off pillar onto empty canvas -> holds >=3s with ZERO idle rAF burn during hold.
    await page.mouse.move(emptyX, emptyY);
    await page.waitForTimeout(500);

    const idleRafCount = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const origRaf = window.requestAnimationFrame.bind(window);
          let calls = 0;
          window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
            calls += 1;
            return origRaf(cb);
          }) as typeof window.requestAnimationFrame;
          setTimeout(() => {
            window.requestAnimationFrame = origRaf;
            resolve(calls);
          }, 900);
        }),
    );
    expect(idleRafCount).toBe(0);

    // At t ~ 1.4s after hover-out (inside 3s hold), label is STILL fully visible.
    await expect(targetLabel).toHaveAttribute('data-shown', 'true');
    await expect(targetLabel).toHaveCSS('opacity', '1');

    // 4. Move pointer onto the lingering floating label itself -> pauses/cancels the 3s decay timer!
    const tLabelBox = (await targetLabel.boundingBox())!;
    await page.mouse.move(tLabelBox.x + tLabelBox.width / 2, tLabelBox.y + tLabelBox.height / 2);
    await page.waitForTimeout(3400);
    await expect(targetLabel).toHaveAttribute('data-shown', 'true');
    await expect(targetLabel).toHaveCSS('opacity', '1');
    await expect(page.getByTestId('pareto3d-inspector')).toContainText('H2O-Q4 (no replay)');

    // 5. Move pointer off floating label -> holds >=3s, then fades cleanly back out after ~3.6s.
    await page.mouse.move(emptyX, emptyY);
    await page.waitForTimeout(1500);
    await expect(targetLabel).toHaveAttribute('data-shown', 'true');
    await expect(targetLabel).toHaveCSS('opacity', '1');

    await page.waitForTimeout(2300);
    await expect(targetLabel).toHaveAttribute('data-shown', 'false');
    expect((await visibleLabelIds(page)).sort()).toEqual(['cf_count_realloc', 'full_kv']);

    // 6. Distinct Click UX (Node): clicking a non-anchor 3D pillar PINS its label (survives >3.5s)
    // and updates the inspector WITHOUT opening the detail popover.
    await page.mouse.move(targetPt.x, targetPt.y);
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(emptyX, emptyY);
    await page.waitForTimeout(220);

    await expect(targetLabel).toHaveClass(/is-pinned/);
    await expect(page.getByTestId('pareto3d-inspector')).toContainText('H2O-Q4 (no replay)');
    expect((await readMethodPopover(page)).open).toBe(false);

    // Stays pinned well past 3.5s!
    await page.waitForTimeout(3500);
    await expect(targetLabel).toHaveAttribute('data-shown', 'true');
    await expect(targetLabel).toHaveCSS('opacity', '1');
    await expect(targetLabel).toHaveClass(/is-pinned/);

    // Clicking the same already-pinned non-anchor pillar again unpins it cleanly.
    await page.mouse.move(targetPt.x, targetPt.y);
    await page.mouse.down();
    await page.mouse.up();
    await expect(targetLabel).not.toHaveClass(/is-pinned/);

    // Re-pin H2O-Q4 pillar, then test Distinct Click UX (Floating Label): opens drafting-plate popover.
    await page.mouse.move(targetPt.x, targetPt.y);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(180);
    await expect(targetLabel).toHaveClass(/is-pinned/);

    await targetLabel.click();
    await page.waitForTimeout(220);

    const popSnap = await readMethodPopover(page);
    expect(popSnap.open).toBe(true);
    expect(popSnap.pointId).toBe('h2o_q4_noreplay');
    expect(popSnap.insideFrame).toBe(true);
    expect(popSnap.horizontalOverflow).toBe(false);
    expect(popSnap.text).toContain('H2O-Q4 (no replay)');
    expect(popSnap.text).toContain('Baseline · Capped');
    expect(popSnap.text).toContain('H5 comparator');
    expect(popSnap.text).toContain('72.0 MiB');
    expect(popSnap.text).not.toMatch(/[\u2012-\u2015]/);
    expect(popSnap.text).not.toMatch(/\(Ours\)|Context Folding 2\.0|Paper v0\d/i);

    const popLink = page.locator(
      '[data-testid="method-detail-popover"] a[href="https://arxiv.org/abs/2306.14048"]',
    );
    await expect(popLink).toBeVisible();
    await expect(popLink).toHaveAttribute('target', '_blank');
    await expect(popLink).toHaveAttribute('rel', 'noopener noreferrer');

    // 7. Mutual exclusion with 3D Pareto Frontier tooltip.
    const handle = frame.locator('.p3d-frontier-handle');
    await handle.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(180);
    expect((await readFrontierTip(page)).open).toBe(true);
    expect((await readMethodPopover(page)).open).toBe(false);

    // Clicking a visible floating label (Oracle) opens its popover, moves focus inside, and dismisses the frontier tooltip!
    const oracleLabel = frame.locator('.p3d-label[data-point-id="full_kv"]');
    await oracleLabel.click();
    await page.waitForTimeout(180);
    expect((await readMethodPopover(page)).open).toBe(true);
    expect((await readMethodPopover(page)).pointId).toBe('full_kv');
    expect((await readFrontierTip(page)).open).toBe(false);
    await expect(page.locator('.p3d-mp-close')).toBeFocused();

    // Escape dismisses the popover cleanly and restores keyboard focus to the triggering floating label.
    await page.keyboard.press('Escape');
    await page.waitForTimeout(180);
    expect((await readMethodPopover(page)).open).toBe(false);
    await expect(oracleLabel).toBeFocused();

    // Closing via the Close button also restores focus to the triggering floating label.
    await oracleLabel.click();
    await expect(page.locator('.p3d-mp-close')).toBeFocused();
    await page.locator('.p3d-mp-close').click();
    expect((await readMethodPopover(page)).open).toBe(false);
    await expect(oracleLabel).toBeFocused();

    // 8. Switch to archived v05 4K dataset, open Quest popover, and verify View in table scroll + highlight + focus.
    await page.locator('button[role="tab"][data-dataset="qwen2_5_3b"]').click();
    await page.waitForTimeout(850);
    const questPt = await pillarClientPoint(page, 'quest_query_aware');
    await page.mouse.move(questPt.x, questPt.y);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(160);
    const questLabel = frame.locator('.p3d-label[data-point-id="quest_query_aware"]');
    await questLabel.click();
    await page.waitForTimeout(180);
    expect((await readMethodPopover(page)).open).toBe(true);
    await expect(page.locator('.p3d-mp-close')).toBeFocused();

    await page.getByTestId('method-popover-jump-table').click();
    await expect(page.getByTestId('baselines-disclosure')).toHaveJSProperty('open', true);
    const tableRow = page.locator(
      '.paper-table[data-dataset="qwen2_5_3b"] tr[data-method-id="quest_query_aware"]',
    );
    await expect(tableRow).toHaveClass(/is-row-highlighted/);
    await expect(tableRow).toHaveAttribute('tabindex', '-1');
    await expect(tableRow).toBeFocused();
    await expect
      .poll(
        () =>
          tableRow.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return r.top >= -40 && r.bottom <= window.innerHeight + 40;
          }),
        { timeout: 3000 },
      )
      .toBe(true);
    expect(errors).toEqual([]);
  });

  test.describe('mobile tap pillar and floating label popover UX', () => {
    test.use({ hasTouch: true });

    for (const vp of [
      { name: '390x844', width: 390, height: 844 },
      { name: '375x667', width: 375, height: 667 },
    ]) {
      test(`taps 3D pillar to pin label, taps label to open stage-clamped popover, and dismisses cleanly on ${vp.name}`, async ({
        page,
      }) => {
        const errors: string[] = [];
        page.on('pageerror', (err) => errors.push(err.message));
        page.on('console', (msg) => {
          if (msg.type() === 'error') errors.push(msg.text());
        });

        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto('/papers/context-folding');
        const frame = page.getByTestId('pareto3d-frame');
        await expect(frame.locator('canvas')).toBeVisible({ timeout: 10_000 });
        await frame.scrollIntoViewIfNeeded();
        await page.waitForTimeout(900);

        // Default Hover mode shows ONLY Hero + Oracle at rest.
        expect((await visibleLabelIds(page)).sort()).toEqual(['cf_count_realloc', 'full_kv']);
        await assertNoOverlayClipping(page);

        // Tap a non-anchor 3D pillar (h2o_q4_noreplay) -> reveals & pins label + updates inspector.
        const targetPt = await pillarClientPoint(page, 'h2o_q4_noreplay');
        expect(targetPt.hitTag).toBe('CANVAS');
        await page.touchscreen.tap(targetPt.x, targetPt.y);
        await page.waitForTimeout(260);

        const targetLabel = frame.locator('.p3d-label[data-point-id="h2o_q4_noreplay"]');
        await expect(targetLabel).toHaveAttribute('data-shown', 'true');
        await expect(targetLabel).toHaveClass(/is-pinned/);
        await expect(page.getByTestId('pareto3d-inspector')).toContainText('H2O-Q4 (no replay)');
        expect((await readMethodPopover(page)).open).toBe(false);
        await assertNoOverlayClipping(page);

        // Tap the visible floating label -> opens stage-clamped detail popover with >=44px action buttons.
        await targetLabel.tap();
        await page.waitForTimeout(260);

        const popSnap = await readMethodPopover(page);
        expect(popSnap.open).toBe(true);
        expect(popSnap.pointId).toBe('h2o_q4_noreplay');
        expect(popSnap.insideFrame).toBe(true);
        expect(popSnap.horizontalOverflow).toBe(false);

        const touchSizes = await page.evaluate(() => {
          const closeBtn = document.querySelector('.p3d-mp-close') as HTMLElement;
          const jumpBtn = document.querySelector('[data-testid="method-popover-jump-table"]') as HTMLElement;
          return {
            closeH: Math.round(closeBtn.getBoundingClientRect().height),
            jumpH: Math.round(jumpBtn.getBoundingClientRect().height),
          };
        });
        expect(touchSizes.closeH).toBeGreaterThanOrEqual(44);
        expect(touchSizes.jumpH).toBeGreaterThanOrEqual(44);

        // First tap on exposed empty stage canvas dismisses popover FIRST while keeping pinned label visible.
        const emptyStagePt = await page.evaluate(() => {
          const frame = document.querySelector('[data-testid="pareto3d-frame"]') as HTMLElement;
          const f = frame.getBoundingClientRect();
          const candidates = [
            { x: f.left + 12, y: f.bottom - 10 },
            { x: f.left + 12, y: f.top + 10 },
            { x: f.right - 12, y: f.bottom - 10 },
            { x: f.right - 12, y: f.top + 10 },
            { x: f.left + 4, y: f.top + f.height / 2 },
          ];
          for (const pt of candidates) {
            if (document.elementFromPoint(pt.x, pt.y)?.tagName === 'CANVAS') return pt;
          }
          return { x: f.left + 12, y: f.bottom - 10 };
        });
        await page.touchscreen.tap(emptyStagePt.x, emptyStagePt.y);
        await page.waitForTimeout(220);
        expect((await readMethodPopover(page)).open).toBe(false);
        await expect(targetLabel).toHaveClass(/is-pinned/);

        // Second tap on empty stage unpins the non-anchor label (back to 2 anchors).
        await page.touchscreen.tap(emptyStagePt.x, emptyStagePt.y);
        await page.waitForTimeout(450);
        await expect(targetLabel).not.toHaveClass(/is-pinned/);
        expect((await visibleLabelIds(page)).sort()).toEqual(['cf_count_realloc', 'full_kv']);

        // Labels: All on mobile is visibly distinct from Hover by revealing non-dominated Pareto frontier nodes without clipping.
        const mobileLabelsBtn = page.getByTestId('toggle-labels');
        await mobileLabelsBtn.tap();
        await expect(mobileLabelsBtn).toHaveAttribute('data-label-mode', 'all');
        await page.waitForTimeout(260);
        expect((await visibleLabelIds(page)).sort()).toEqual([
          'cf_count_realloc',
          'cf_count_realloc_noreplay',
          'full_kv',
        ]);
        await assertNoOverlayClipping(page);
        expect(errors).toEqual([]);
      });
    }
  });

  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`View in table opens and focuses the matching N=64 row at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      if (viewport.width === 390) await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/papers/context-folding');
      await page.getByTestId('pareto3d-frame').scrollIntoViewIfNeeded();

      const drawers = page.locator('[data-paper-disclosure]');
      await expect(drawers).toHaveCount(6);
      await expect(page.locator('details[open]')).toHaveCount(0);
      await expect(page.locator('.paper-table:visible')).toHaveCount(1);
      await expect(page.getByTestId('ernie-zone-table4')).toBeVisible();
      await expect(page.getByTestId('mechanism-diagram')).toBeVisible();
      await expect(page.getByTestId('confirmatory-results')).toBeHidden();

      const label = page.locator('.p3d-label[data-point-id="cf_count_realloc"]');
      await label.click();
      await page.getByTestId('method-popover-jump-table').click();
      const drawer = page.getByTestId('confirmatory-disclosure');
      await expect(drawer).toHaveJSProperty('open', true);
      await expect(page.locator('details[open]')).toHaveCount(1);
      await expect(drawer.locator('[data-ledger-tab="qwen2_5_3b_16k_core"]')).toHaveAttribute(
        'aria-selected', 'true',
      );
      const row = drawer.locator(
        '[data-v09-table="qwen2_5_3b_16k_core"] [data-v09-row="cf_count_realloc"]',
      );
      await expect(row).toBeFocused();
      await expect(row).toHaveClass(/is-row-highlighted/);
      await expect(row.locator('.table-method-name')).toBeInViewport();
      await page.getByTestId('confirmatory-disclosure-toggle').press('Space');
      await expect(drawer).toHaveJSProperty('open', false);
      await expect(row).toBeHidden();
    });
  }

  for (const vp of [
    { name: 'desktop-1440', width: 1440, height: 900 },
    { name: 'phone-390', width: 390, height: 844 },
  ]) {
    test(`disclosure decode sweeps without clipping, height jumps, or close color flash at ${vp.name}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/papers/context-folding');

      const toggle = page.getByTestId('confirmatory-disclosure-toggle');
      await toggle.scrollIntoViewIfNeeded();
      await page.mouse.move(10, 10);

      const sampleSweep = async (expectedOpen: boolean) => {
        const resultPromise = page.evaluate(
          ({ expected }) =>
            new Promise<{
              frames: number;
              sawDecoding: boolean;
              sawHeadCell: boolean;
              clippedFrames: number;
              wrongOpenFrames: number;
              closeAccentFrames: number;
              minSumH: number;
              maxSumH: number;
              uniqueWordTopLayouts: number;
              finalDecoding: boolean;
            }>((resolve) => {
              const details = document.querySelector('[data-testid="confirmatory-disclosure"]') as HTMLDetailsElement;
              const summary = details.querySelector('summary') as HTMLElement;
              const slot = summary.querySelector('.decode-slot') as HTMLElement;
              const live = summary.querySelector('.decode-live') as HTMLElement;
              const closedColor = getComputedStyle(document.documentElement)
                .getPropertyValue('--homepage-ink')
                .trim();

              let frames = 0;
              let sawOpenTransition = false;
              let sawDecoding = false;
              let sawHeadCell = false;
              let clippedFrames = 0;
              let wrongOpenFrames = 0;
              let closeAccentFrames = 0;
              let minSumH = Infinity;
              let maxSumH = 0;
              const wordTopSets = new Set<string>();
              const start = performance.now();

              const tick = () => {
                frames += 1;
                if (details.open === expected) sawOpenTransition = true;
                else if (sawOpenTransition) wrongOpenFrames += 1;

                const isDec = slot.getAttribute('data-decoding') === 'true';
                if (isDec) sawDecoding = true;
                if (live.querySelector('.decode-cell[data-state="head"]')) sawHeadCell = true;
                const words = Array.from(live.querySelectorAll('.decode-word'));
                if (words.length > 0) {
                  wordTopSets.add(words.map((w) => Math.round(w.getBoundingClientRect().top)).join(','));
                }

                const sh = summary.getBoundingClientRect().height;
                if (sh < minSumH) minSumH = sh;
                if (sh > maxSumH) maxSumH = sh;

                if (
                  live.scrollHeight > live.clientHeight + 1 ||
                  live.scrollWidth > live.clientWidth + 1
                ) {
                  clippedFrames += 1;
                }

                if (!expected && sawOpenTransition && isDec) {
                  const liveColor = getComputedStyle(live).color;
                  const sumColor = getComputedStyle(summary).color;
                  // Container color must stay settled ink on close, not flash back to accent.
                  if (liveColor !== sumColor && closedColor) {
                    closeAccentFrames += 1;
                  }
                }

                const settled = sawDecoding && !isDec;
                if (!settled && performance.now() - start < 2000) {
                  requestAnimationFrame(tick);
                } else {
                  resolve({
                    frames,
                    sawDecoding,
                    sawHeadCell,
                    clippedFrames,
                    wrongOpenFrames,
                    closeAccentFrames,
                    minSumH,
                    maxSumH,
                    uniqueWordTopLayouts: wordTopSets.size,
                    finalDecoding: slot.getAttribute('data-decoding') === 'true',
                  });
                }
              };
              requestAnimationFrame(tick);
            }),
          { expected: expectedOpen },
        );

        await toggle.click();
        await page.mouse.move(10, 10);
        return resultPromise;
      };

      const openSnap = await sampleSweep(true);
      expect(openSnap.sawDecoding).toBe(true);
      expect(openSnap.sawHeadCell).toBe(true);
      expect(openSnap.clippedFrames).toBe(0);
      expect(openSnap.wrongOpenFrames).toBe(0);
      expect(openSnap.uniqueWordTopLayouts).toBe(1);
      expect(openSnap.maxSumH - openSnap.minSumH).toBeLessThanOrEqual(0.5);
      expect(openSnap.finalDecoding).toBe(false);

      const closeSnap = await sampleSweep(false);
      expect(closeSnap.sawDecoding).toBe(true);
      expect(closeSnap.sawHeadCell).toBe(true);
      expect(closeSnap.clippedFrames).toBe(0);
      expect(closeSnap.wrongOpenFrames).toBe(0);
      expect(closeSnap.closeAccentFrames).toBe(0);
      expect(closeSnap.uniqueWordTopLayouts).toBe(1);
      expect(closeSnap.maxSumH - closeSnap.minSumH).toBeLessThanOrEqual(0.5);
      expect(closeSnap.finalDecoding).toBe(false);
    });
  }

  test('opens the baseline and scaling tables independently and keeps the footer accessible', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/papers/context-folding');
    await expect(page.locator('[data-testid="pareto3d-frame"] canvas')).toBeVisible({ timeout: 10_000 });

    const baselines = page.getByTestId('baselines-disclosure');
    await expect(baselines).toHaveJSProperty('open', false);
    await page.getByTestId('baselines-disclosure-toggle').click();
    await expect(baselines.getByRole('heading', { name: 'Full baseline field: 4K' })).toBeVisible();
    await expect(baselines.getByRole('heading', { name: 'Full baseline field: 16K' })).toBeVisible();

    const disclosure = page.getByTestId('cfv1-disclosure');
    const toggle = page.getByTestId('cfv1-disclosure-toggle');
    await expect(disclosure).toHaveJSProperty('open', false);
    await expect(toggle).toContainText('Model and length scaling archive (5 runs)');
    await toggle.click();
    await expect(disclosure).toHaveJSProperty('open', true);
    await expect(disclosure.locator('table:visible')).toHaveCount(5);
    for (const heading of [
      'Qwen2.5-7B · 4K (scaling archive)',
      'Qwen2.5-7B · 8K (scaling archive)',
      'Qwen2.5-7B · 16K (scaling archive)',
      'SmolLM2-1.7B · 4K (scaling archive)',
      'SmolLM2-1.7B · 8K (scaling archive)',
    ]) {
      await expect(disclosure.getByRole('heading', { level: 3, name: heading })).toBeVisible();
    }

    // Clicking toggles back closed cleanly.
    await toggle.click();
    await expect(disclosure).toHaveJSProperty('open', false);
    await expect(disclosure.locator('table:visible')).toHaveCount(0);
    await expect(baselines).toHaveJSProperty('open', true);

    // View in table on a CFv1 dataset method auto-expands the CFv1 collapse, highlights, and scrolls to the row.
    const qwen7bTab = page.locator('button[role="tab"][data-dataset="qwen2_5_7b"]');
    await qwen7bTab.scrollIntoViewIfNeeded();
    await qwen7bTab.click();
    await page.waitForTimeout(850);

    const cfv1HeroLabel = page.locator('.p3d-label[data-point-id="hybrid_novel"]');
    await expect(cfv1HeroLabel).toBeVisible();
    await cfv1HeroLabel.click();
    await expect(page.getByTestId('method-detail-popover')).toHaveAttribute('data-open', 'true');

    await page.getByTestId('method-popover-jump-table').click();
    await expect(disclosure).toHaveJSProperty('open', true);

    const cfv1Row = page.locator(
      '.paper-table[data-dataset="qwen2_5_7b"] tr[data-method-id="hybrid_novel"]',
    );
    await expect(cfv1Row).toHaveClass(/is-row-highlighted/);
    await expect
      .poll(
        () =>
          cfv1Row.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return r.top >= -40 && r.bottom <= window.innerHeight + 40;
          }),
        { timeout: 3000 },
      )
      .toBe(true);

    // Mobile 390x844: CFv1 collapse and StudioButton footer meet >=44px targets with zero horizontal overflow.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    const mobileMetrics = await page.evaluate(() => {
      const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth;
      const backBtn = document.querySelector('.paper-footer a.studio-btn[href="/papers"]') as HTMLElement;
      const homeBtn = document.querySelector('.paper-footer a.studio-btn[href="/"]') as HTMLElement;
      const emailBtn = document.querySelector('.paper-footer button.homepage-email-button') as HTMLElement;
      const disc = document.querySelector('[data-testid="cfv1-disclosure"]') as HTMLElement;
      const discBtn = document.querySelector('[data-testid="cfv1-disclosure-toggle"]') as HTMLElement;
      const titleSlot = discBtn.querySelector('.decode-slot') as HTMLElement;
      const discRect = disc.getBoundingClientRect();
      const titleRect = titleSlot.getBoundingClientRect();
      return {
        overflow,
        titleInsideBox: titleRect.right <= discRect.right - 1 && titleRect.left >= discRect.left + 1,
        backH: Math.round(backBtn.getBoundingClientRect().height),
        homeH: Math.round(homeBtn.getBoundingClientRect().height),
        emailH: Math.round(emailBtn.getBoundingClientRect().height),
        discH: Math.round(discBtn.getBoundingClientRect().height),
      };
    });
    expect(mobileMetrics.overflow).toBe(false);
    expect(mobileMetrics.titleInsideBox).toBe(true);
    expect(mobileMetrics.backH).toBeGreaterThanOrEqual(44);
    expect(mobileMetrics.homeH).toBeGreaterThanOrEqual(44);
    expect(mobileMetrics.emailH).toBeGreaterThanOrEqual(44);
    expect(mobileMetrics.discH).toBeGreaterThanOrEqual(44);

    await expect(page.locator('body')).not.toContainText(/[\u2013\u2014]/);
    expect(errors).toEqual([]);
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
    await expect(page).toHaveTitle(
      'Context Folding Compresses KV Caches | JJH DIGITAL',
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://jjhdigital.com/papers/context-folding',
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      'https://jjhdigital.com/papers/context-folding',
    );

    const opening = page.locator('.paper-header');
    await expect(opening.locator('.paper-intro-single')).toHaveCount(1);
    await expect(opening).toContainText('real-token exemplars, calibrated integer counts');
    await expect(opening).toContainText('bounded verbatim replay');
    await expect(opening).toContainText('pushed the memory-quality frontier');
    await expect(opening).toContainText('live four-Spark serving tests');
    await expect(opening).not.toContainText(
      /peak VRAM|v2_calib|Python|M4C · H5|RULER-6 · H6|before the question arrives/,
    );
    const highlights = opening.locator('.paper-highlights > div');
    await expect(highlights).toHaveText([
      /KV Compression.*8x.*Qwen2\.5-3B at 16K.*12\.5%/,
      /No-Replay Gain.*\+17\.86 pp.*H2O-Q4 on 16K M4C.*no replay.*pHolm = 0\.00006/,
      /Needle Recall.*0\.969.*62\/64.*1\/8.*Full KV.*0\.922 \(59\/64\)/,
      /Decode Speedup.*\+20-39%.*C=4 on four DGX Sparks.*\+39\.0% at 15K.*\+19\.9% at 32K.*\+22\.7% at 64K/,
    ]);
    await expect(opening.locator('.paper-serving')).toHaveCount(0);
    // All rows arrive in the initial HTML. Native disclosure controls work without hydration.
    await expect(page.locator('details[open]')).toHaveCount(0);
    await expect(page.locator('.paper-table')).toHaveCount(12);
    await expect(page.locator('.paper-table:visible')).toHaveCount(1);
    for (const toggle of await page.locator('[data-paper-disclosure] > summary').all()) {
      await toggle.click();
    }
    await expect(page.locator('details[open]')).toHaveCount(6);
    await expect(page.locator('.paper-table:visible')).toHaveCount(12);
    const findings = page.locator('section[aria-labelledby="findings-heading"]');
    await expect(findings).toContainText('88.8%');
    await expect(findings).toContainText('9,027 pairs to 0');
    await expect(findings).toContainText('26.35%');
    await expect(findings).toContainText('total integer multiplicity');
    await expect(findings).toContainText('18-26 ms');
    await expect(findings).toContainText('32/32');
    await expect(findings).toContainText('1.98x-2.46x');
    await expect(findings).toContainText('a path to 6-8x KV compression or more');
    await expect(page.locator('.paper-sheet-inner')).not.toContainText(/[\u2013\u2014]|\bH7\b|41f91a0|JJH-1/);

    // Author, publisher, and ORCID remain accessible in the folio without JS.
    await expect(page.getByTestId('paper-author-slot')).toContainText(
      'Author Jake Harris · Publisher JJH Digital',
    );
    await expect(
      page.locator('.paper-protocol a[href="https://orcid.org/0009-0004-4292-7223"]'),
    ).toBeVisible();

    // All four ConfirmatoryLedger N=64 panels and tables are visible and crawlable sequentially without JS.
    const ledgerPanels = page.locator('.confirmatory-ledger-panel');
    await expect(ledgerPanels).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      await expect(ledgerPanels.nth(i)).toBeVisible();
    }
    await expect(page.locator('.paper-table[data-v09-table="qwen2_5_3b_4k"]')).toBeVisible();
    await expect(page.locator('.paper-table[data-v09-table="qwen2_5_3b_16k_core"]')).toBeVisible();
    await expect(page.locator('.paper-table[data-v09-table="qwen2_5_3b_16k_ruler6"]')).toBeVisible();
    await expect(page.locator('.paper-table[data-v09-table="smollm2_1_7b_4k"]')).toBeVisible();

    // All four v09 Concept Guide panels are visible and crawlable in HTML without JS.
    const guidePanels = page.locator('.concept-guide-panel');
    await expect(guidePanels).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      await expect(guidePanels.nth(i)).toBeVisible();
    }
    await expect(page.locator('.concept-guide')).toContainText('6.4x logit MAE');
    await expect(page.locator('.concept-guide')).toContainText('88.8%');
    await expect(page.locator('.concept-guide')).toContainText('K <= M - P - U');
    await expect(page.locator('.concept-guide')).toContainText('30/30 (100%)');

    // Confirmatory N=64 tables (4) + Production matched 3-wave table (1) + earlier sealed Pareto tables (7) = 12 total SSR tables, zero TBD badges.
    await expect(page.locator('.paper-table[data-v09-table]')).toHaveCount(5);
    await expect(page.locator('.paper-table[data-dataset]')).toHaveCount(10);
    await expect(page.locator('.paper-results-archived table')).toHaveCount(7);
    await expect(page.locator('.paper-tbd-badge')).toHaveCount(0);
    await expect(page.locator('.paper-table[data-v09-table="qwen2_5_3b_4k"]')).toContainText('0.788');
    await expect(page.locator('.paper-table[data-v09-table="qwen2_5_3b_16k_core"]')).toContainText('0.687');
    await expect(page.locator('.paper-table[data-v09-table="qwen2_5_3b_16k_ruler6"]')).toContainText('0.531');
    await expect(page.locator('.paper-table[data-v09-table="smollm2_1_7b_4k"]')).toContainText('0.572');
    await expect(page.locator('.paper-table[data-v09-table="ernie_table4_refresh"]')).toContainText('7.35');
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b"]')).toBeVisible();
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b_16k"]')).toBeVisible();
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_7b"]')).toBeVisible();
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_7b_8k"]')).toBeVisible();
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_7b_16k"]')).toBeVisible();
    await expect(page.locator('.paper-table[data-dataset="smollm2_1_7b"]')).toBeVisible();
    await expect(page.locator('.paper-table[data-dataset="smollm2_1_7b_8k"]')).toBeVisible();
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b"] tbody tr')).toHaveCount(16);
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b_16k"] tbody tr')).toHaveCount(12);
    await expect(page.locator('.paper-table[data-dataset="smollm2_1_7b"] tbody tr')).toHaveCount(10);
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b"]')).toContainText('H2O-Q4 (reimpl.)');
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b"]')).toContainText('KIVI-2bit (reimpl.)');
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b"]')).toContainText('D2O (reimpl.)');
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b"]')).toContainText(
      'CFv2 Calibrated',
    );
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b"]')).toContainText(
      'KVMerger (reimpl.)',
    );
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b_16k"]')).toContainText('8.19x');
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b_16k"]')).toContainText('64.9%');
    await expect(page.locator('.paper-table[data-dataset="smollm2_1_7b"]')).toContainText('CFv1');
    await expect(page.locator('.paper-table[data-dataset="smollm2_1_7b"]')).toContainText('7.80x');
    await expect(page.locator('.paper-table[data-dataset="smollm2_1_7b"]')).toContainText('99.1 MiB');
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b"]')).toContainText('7.38x');
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b"]')).toContainText('66.4%');
    await expect(page.locator('.paper-table[data-dataset="qwen2_5_3b"]')).toContainText('19.6 MiB');

    const schema = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
    expect(schema['@context']).toBe('https://schema.org');
    expect(schema['@graph'].some((n: { '@type': string }) => n['@type'] === 'ScholarlyArticle')).toBe(true);
    expect(schema['@graph'].some((n: { '@type': string }) => n['@type'] === 'Dataset')).toBe(true);
    expect(schema['@graph'].some((n: { '@type': string }) => n['@type'] === 'BreadcrumbList')).toBe(true);
    const founder = schema['@graph'].find((n: { '@type': string }) => n['@type'] === 'Person');
    expect(founder).toMatchObject({
      '@id': 'https://jjhdigital.com/#founder',
      name: 'Jake Harris',
      identifier: 'https://orcid.org/0009-0004-4292-7223',
    });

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
    await expect(page.locator('h1')).toHaveText('Papers');
    await expect(page.locator('body')).not.toContainText('Qwen2.5-7B, Qwen2.5-3B & SmolLM2-1.7B');
    await expect(page.locator('body')).not.toContainText(
      'Research notes and evaluations published by JJH DIGITAL.',
    );
    await expect(page.locator('body')).not.toContainText(/[\u2013\u2014]/);

    const modelsRes = await page.goto('/models');
    expect(modelsRes?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: 'Models' })).toBeVisible();
    await expect(page.locator('h1')).toHaveText('Models');
    await expect(page.locator('body')).not.toContainText(/[\u2013\u2014]/);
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
    await expect(masthead.locator('.editorial-masthead-caption')).toHaveCount(0);
    await expect(masthead).not.toContainText(/Folio Serif|01\/06/i);

    const trigger = masthead.locator('.editorial-masthead-trigger');
    const initialMastheadBox = (await masthead.boundingBox())!;
    const initialListBox = (await page.locator('.paper-index').boundingBox())!;

    // Pointer click triggers die-inspired pixel morph and advances face cleanly.
    const morphSeen = masthead.evaluate(
      (node) =>
        new Promise<boolean>((resolve) => {
          const observer = new MutationObserver(() => {
            if (node.getAttribute('data-morphing') === 'true') {
              observer.disconnect();
              resolve(true);
            }
          });
          observer.observe(node, { attributes: true, attributeFilter: ['data-morphing'] });
          setTimeout(() => {
            observer.disconnect();
            resolve(false);
          }, 1200);
        }),
    );

    await trigger.click();
    expect(await morphSeen).toBe(true);
    await expect(masthead).toHaveAttribute('data-face-index', '1');
    await expect(masthead).not.toHaveAttribute('data-morphing', 'true', { timeout: 2000 });

    const afterClickBox = (await masthead.boundingBox())!;
    const afterListBox = (await page.locator('.paper-index').boundingBox())!;
    expect(Math.abs(afterClickBox.height - initialMastheadBox.height)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(afterListBox.y - initialListBox.y)).toBeLessThanOrEqual(0.5);

    // Keyboard activation (Enter) advances to face 2 and settles cleanly.
    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(masthead).toHaveAttribute('data-face-index', '2');
    await expect(masthead).not.toHaveAttribute('data-morphing', 'true', { timeout: 2000 });

    // Mobile 390x844: cycle across all 6 faces with zero horizontal overflow and zero height shift.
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

  test('/models masthead runs autoregressive quantized decode on pointer & keyboard with zero CLS and zero mobile overflow', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/models');
    const masthead = page.getByTestId('models-masthead');
    await expect(masthead).toHaveAttribute('data-ready', 'true');
    await expect(masthead).toHaveAttribute('data-state-index', '0');
    await expect(page.getByRole('heading', { level: 1, name: 'Models' })).toBeVisible();
    await expect(masthead.locator('.editorial-masthead-caption')).toHaveCount(0);
    await expect(masthead).not.toContainText(/FP16|Greedy Decode/i);
    await expect(page.locator('body')).not.toContainText(/[\u2013\u2014]/);

    const trigger = masthead.locator('.editorial-masthead-trigger');
    const initialBox = (await masthead.boundingBox())!;
    const initialNoteBox = (await page.locator('.letterhead-note').boundingBox())!;

    const samplingSeen = masthead.evaluate(
      (node) =>
        new Promise<boolean>((resolve) => {
          const observer = new MutationObserver(() => {
            if (node.getAttribute('data-sampling') === 'true') {
              observer.disconnect();
              resolve(true);
            }
          });
          observer.observe(node, { attributes: true, attributeFilter: ['data-sampling'] });
          setTimeout(() => {
            observer.disconnect();
            resolve(false);
          }, 1200);
        }),
    );

    await trigger.click();
    expect(await samplingSeen).toBe(true);
    await expect(masthead).toHaveAttribute('data-state-index', '1');
    await expect(masthead).toHaveAttribute('data-precision', 'INT8');
    await expect(masthead).not.toHaveAttribute('data-sampling', 'true', { timeout: 2000 });

    const afterBox = (await masthead.boundingBox())!;
    const afterNoteBox = (await page.locator('.letterhead-note').boundingBox())!;
    expect(Math.abs(afterBox.height - initialBox.height)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(afterNoteBox.y - initialNoteBox.y)).toBeLessThanOrEqual(0.5);

    // Keyboard activation (Space) advances to state 2 (BF16).
    await trigger.focus();
    await page.keyboard.press('Space');
    await expect(masthead).toHaveAttribute('data-state-index', '2');
    await expect(masthead).toHaveAttribute('data-precision', 'BF16');
    await expect(masthead).not.toHaveAttribute('data-sampling', 'true', { timeout: 2000 });

    // Mobile 390x844: cycle across all 6 states with zero horizontal overflow and zero height shift.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/models');
    await expect(masthead).toHaveAttribute('data-ready', 'true');
    const mobileStart = (await masthead.boundingBox())!;
    for (let step = 1; step <= 6; step++) {
      await trigger.click();
      await expect(masthead).toHaveAttribute('data-state-index', String(step % 6));
      await expect(masthead).not.toHaveAttribute('data-sampling', 'true', { timeout: 2000 });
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
    await page.waitForTimeout(3700);
    // Must not auto-cycle under reduced motion.
    await expect(papersMasthead).toHaveAttribute('data-face-index', '0');
    await expect(papersMasthead).not.toHaveAttribute('data-morphing', 'true');
    // Manual click still updates typeface immediately with zero canvas morph.
    await papersMasthead.locator('.editorial-masthead-trigger').click();
    await expect(papersMasthead).toHaveAttribute('data-face-index', '1');
    await expect(papersMasthead).not.toHaveAttribute('data-morphing', 'true');

    await page.goto('/models');
    const modelsMasthead = page.getByTestId('models-masthead');
    await expect(modelsMasthead).toHaveAttribute('data-ready', 'true');
    await expect(modelsMasthead).toHaveAttribute('data-state-index', '0');
    await page.waitForTimeout(4100);
    await expect(modelsMasthead).toHaveAttribute('data-state-index', '0');
    await expect(modelsMasthead).not.toHaveAttribute('data-sampling', 'true');
    await modelsMasthead.locator('.editorial-masthead-trigger').click();
    await expect(modelsMasthead).toHaveAttribute('data-state-index', '1');
    await expect(modelsMasthead).not.toHaveAttribute('data-sampling', 'true');
  });
});
