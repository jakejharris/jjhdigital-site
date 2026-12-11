import { expect, test } from '@playwright/test';

test.describe('MechanismDiagram interactive animations', () => {
  test('renders all 3 animated stages, playback controls, path highlighting, and mode transitions on desktop', async ({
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

    const mech = page.getByTestId('mechanism-diagram');
    await mech.scrollIntoViewIfNeeded();
    await expect(mech).toBeVisible();
    await expect(mech).toHaveAttribute('data-anim-state', 'running');
    await expect(mech).not.toContainText('—');
    await expect(mech).not.toContainText(/Frank-Wolfe/i);

    // Stage 01: Mass Store + RHT-Q4 renders packets, RHT-Q4 gate, and interactive slot highlighting
    const stage1Svg = mech.getByTestId('mass-store-svg');
    await expect(stage1Svg).toBeVisible();

    // Replay cycle and verify packets animate along paths
    await mech.getByTestId('mechanism-replay').click();
    await expect(mech.getByTestId('mass-packet-t1')).toBeVisible({ timeout: 2500 });
    const pktPosA = await mech.getByTestId('mass-packet-t1').getAttribute('x');
    await page.waitForTimeout(260);
    const pktPosB = await mech.getByTestId('mass-packet-t1').getAttribute('x');
    expect(Number(pktPosB)).not.toBe(Number(pktPosA));

    // Pause stops motion cleanly, Play resumes
    const playPauseBtn = mech.getByTestId('mechanism-play-pause');
    await playPauseBtn.click();
    await expect(mech).toHaveAttribute('data-anim-state', 'paused');
    await expect(playPauseBtn).toContainText('Play');

    // Interactive tap on Pinned Atom slot highlights its exact stream -> slot -> bias path
    const pinnedSlot = mech.getByTestId('mass-slot-1');
    await pinnedSlot.click();
    await expect(stage1Svg).toHaveAttribute('data-highlighted-group', '1');
    await expect(mech.getByTestId('mass-trace-note')).toContainText('Pinned Atom');
    await pinnedSlot.click();
    await expect(stage1Svg).toHaveAttribute('data-highlighted-group', 'none');

    // Resume playback
    await playPauseBtn.click();
    await expect(mech).toHaveAttribute('data-anim-state', 'running');
    await expect(playPauseBtn).toContainText('Pause');

    // Stage 02: RoPE Phase & Bessel rotates live vectors and smoothly toggles CFv2 Bessel vs KVMerger Cosine
    await mech.locator('button[data-stage="phase-readout"]').click();
    const stage2Svg = mech.getByTestId('phase-readout-svg');
    await expect(stage2Svg).toBeVisible();
    await expect(stage2Svg).toHaveAttribute('data-phase-mode', 'cf2');
    await expect(mech).toContainText('quenched Fenton-Wilkinson');

    const vecLine = stage2Svg.locator('[data-testid="rope-vector-1"] line');
    const x2Before = Number(await vecLine.getAttribute('x2'));
    await page.waitForTimeout(320);
    const x2After = Number(await vecLine.getAttribute('x2'));
    expect(Math.abs(x2After - x2Before)).toBeGreaterThan(0.5);

    // Measure high-frequency band 3 width in CFv2 Bessel vs KVMerger Cosine
    const band3Bar = stage2Svg.getByTestId('phase-band-bar-3');
    const cf2Width = Number(await band3Bar.getAttribute('width'));
    expect(cf2Width).toBeGreaterThan(240);

    await mech.getByTestId('phase-mode-naive').click();
    await expect(stage2Svg).toHaveAttribute('data-phase-mode', 'naive');
    await page.waitForTimeout(550);
    const naiveWidth = Number(await band3Bar.getAttribute('width'));
    expect(naiveWidth).toBeLessThan(60);
    await expect(stage2Svg.getByTestId('phase-amplitude-readout')).toContainText('cancelled');

    // Toggle back to CFv2 Bessel and verify Bessel envelope & high retention restore
    await mech.getByTestId('phase-mode-cf2').click();
    await page.waitForTimeout(550);
    const restoredWidth = Number(await band3Bar.getAttribute('width'));
    expect(restoredWidth).toBeGreaterThan(240);
    await expect(stage2Svg.getByTestId('bessel-envelope-ring')).toBeVisible();

    // Stage 03: Pinned Atoms-Win Replay scans tape, extracts atoms, conserves mass, and toggles cleanly
    await mech.locator('button[data-stage="atoms-replay"]').click();
    const stage3Svg = mech.getByTestId('atoms-replay-svg');
    await expect(stage3Svg).toBeVisible();
    await expect(stage3Svg).toHaveAttribute('data-replay-active', 'true');

    // Wait for extraction to complete in the active cycle (takes ~3.5s)
    await expect(stage3Svg.getByTestId('replay-slot-b')).toHaveAttribute('data-pinned', 'true', {
      timeout: 5500,
    });
    await expect(stage3Svg.getByTestId('replay-cluster-chip')).toContainText('n = 5');
    await expect(stage3Svg.getByTestId('replay-exact-value')).toContainText('100% exact');
    const onBarWidth = Number(await stage3Svg.getByTestId('replay-exact-bar').getAttribute('width'));
    expect(onBarWidth).toBeGreaterThan(390);

    // Toggle Folded Only and verify mass restores to n = 7 and exact bar drops smoothly
    await mech.getByTestId('replay-mode-off').click();
    await expect(stage3Svg).toHaveAttribute('data-replay-active', 'false');
    await page.waitForTimeout(480);
    await expect(stage3Svg.getByTestId('replay-cluster-chip')).toContainText('n = 7');
    await expect(stage3Svg.getByTestId('replay-slot-a')).toHaveAttribute('data-pinned', 'false');
    const offBarWidth = Number(await stage3Svg.getByTestId('replay-exact-bar').getAttribute('width'));
    expect(offBarWidth).toBeLessThan(150);

    // Offscreen IntersectionObserver pauses animation loop when scrolled away
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(mech).toHaveAttribute('data-anim-state', 'offscreen', { timeout: 2000 });

    expect(errors).toEqual([]);
  });

  test('honors prefers-reduced-motion: reduce with settled final state and zero looping motion', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/papers/context-folding');

    const mech = page.getByTestId('mechanism-diagram');
    await mech.scrollIntoViewIfNeeded();
    await expect(mech).toHaveAttribute('data-anim-state', 'reduced');
    await expect(mech.getByTestId('mechanism-play-pause')).toBeDisabled();

    // Stage 01 settled immediately with final counts and no traveling packets
    await expect(mech.getByTestId('mass-chip-0')).toHaveText('n=4');
    await expect(mech.getByTestId('mass-chip-1')).toHaveText('n=1');
    await expect(mech.getByTestId('mass-chip-2')).toHaveText('n=7');
    await expect(mech.locator('[data-testid^="mass-packet-"]')).toHaveCount(0);

    // Stage 02 settled with static vectors and instant toggle
    await mech.locator('button[data-stage="phase-readout"]').click();
    const vecLine = mech.locator('[data-testid="rope-vector-1"] line');
    const x1 = await vecLine.getAttribute('x2');
    await page.waitForTimeout(300);
    const x2 = await vecLine.getAttribute('x2');
    expect(x2).toBe(x1);

    await mech.getByTestId('phase-mode-naive').click();
    await expect(mech.getByTestId('phase-readout-svg')).toHaveAttribute('data-mode-blend', '0.00');

    // Stage 03 settled immediately with pinned atoms active and zero traveling packets
    await mech.locator('button[data-stage="atoms-replay"]').click();
    await expect(mech.getByTestId('replay-slot-a')).toHaveAttribute('data-pinned', 'true');
    await expect(mech.getByTestId('replay-slot-b')).toHaveAttribute('data-pinned', 'true');
    await expect(mech.getByTestId('replay-cluster-chip')).toContainText('n = 5');
    await expect(mech.getByTestId('replay-exact-value')).toContainText('100% exact');
    await expect(mech.getByTestId('replay-scan-head')).toHaveCount(0);
  });

  test('renders cleanly with zero horizontal page overflow on mobile 390x844', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/papers/context-folding');

    const mech = page.getByTestId('mechanism-diagram');
    await mech.scrollIntoViewIfNeeded();
    await expect(mech).toBeVisible();

    for (const stage of ['mass-store', 'phase-readout', 'atoms-replay'] as const) {
      await mech.locator(`button[data-stage="${stage}"]`).click();
      await page.waitForTimeout(160);
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);
    }

    expect(errors).toEqual([]);
  });
});
