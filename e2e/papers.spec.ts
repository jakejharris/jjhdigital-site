import { expect, test } from '@playwright/test';

const ZENODO_PREVIEW_URL = 'https://zenodo.org/records/25174623/preview/context-folding.pdf';
const GITHUB_URL = 'https://github.com/jakejharris/context-folding';

test('renders /papers index linking directly to Zenodo preview and GitHub with click-to-reveal footer Email', async ({
  context,
  page,
  request,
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

  const titleLink = page.locator('.paper-list-title a');
  await expect(titleLink).toContainText('Context Folding Compresses KV Caches');
  await expect(titleLink).toHaveAttribute('href', ZENODO_PREVIEW_URL);
  await expect(titleLink).toHaveAttribute('target', '_blank');
  await expect(titleLink).toHaveAttribute('rel', 'noopener noreferrer');

  const summary = page.locator('.paper-index .paper-summary');
  await expect(summary.locator('p')).toHaveCount(1);
  await expect(summary).toContainText('6.7x to 8x');
  await expect(summary).toContainText('without retraining');
  await expect(summary).toContainText('total context bandwidth');
  await expect(summary).toContainText('memory-quality Pareto frontier');
  await expect(summary).toContainText('6.4x');
  await expect(summary).toContainText('+20-39%');

  const readPaper = page.getByRole('link', { name: 'Read paper' });
  await expect(readPaper).toHaveAttribute('href', ZENODO_PREVIEW_URL);
  await expect(readPaper).toHaveAttribute('target', '_blank');
  await expect(readPaper).toHaveAttribute('rel', 'noopener noreferrer');

  const github = page.getByRole('link', { name: 'GitHub' });
  await expect(github).toHaveAttribute('href', GITHUB_URL);
  await expect(github).toHaveAttribute('target', '_blank');
  await expect(github).toHaveAttribute('rel', 'noopener noreferrer');

  await expect(page.locator('body')).not.toContainText(/[\u2013\u2014]/);

  // Footer click-to-reveal Email button copies site.email and expands without navigating.
  const emailBtn = page.locator('.paper-footer button.homepage-email-button');
  await expect(emailBtn).toBeVisible();
  await expect(emailBtn).toHaveAttribute('data-variant', 'click-reveal');
  await emailBtn.click();
  await expect(emailBtn).toHaveAttribute('data-expanded', 'true');
  await expect(emailBtn).toHaveAttribute('data-copied', 'true');
  await expect(page.locator('.paper-footer .email-feedback')).toHaveText('Copied to clipboard');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('jake@jjhdigital.com');

  // Mobile 390x844 check: zero horizontal overflow and balanced title wrapping.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(100);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  const titleTextWrap = await page
    .locator('.paper-list-title')
    .evaluate((el) => getComputedStyle(el).textWrap);
  expect(titleTextWrap).toBe('balance');

  expect(errors).toEqual([]);

  // /papers/context-folding detail route is intentionally absent in this PR.
  const detailRes = await request.get('/papers/context-folding');
  expect(detailRes.status()).toBe(404);
});
