import { expect, test } from '@playwright/test';

test.use({ javaScriptEnabled: false });

test('company identity is crawlable with consistent search and share metadata', async ({ page, request }) => {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  expect(response?.headers()['x-robots-tag'] ?? '').not.toMatch(/noindex/i);
  for (const directive of await page.locator('meta[name="robots"], meta[name="googlebot"]').all()) {
    expect(await directive.getAttribute('content')).not.toMatch(/noindex/i);
  }
  await expect(page).toHaveTitle('JJH DIGITAL | AI Studio');
  await expect(page.locator('head > title')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://jjhdigital.com');
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('JJH DIGITAL');
  await expect(page.locator('.wordmark-type')).toHaveText('JJH DIGITAL');
  await expect(page.locator('.letterhead-note a')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText(/Jake Harris/i);

  const expectedDescription =
    'JJH DIGITAL is an AI studio. We design and build AI systems and the products around them.';
  await expect(page.locator('.letterhead-note p')).toHaveText(expectedDescription);

  const description = await page.locator('meta[name="description"]').getAttribute('content');
  expect(description).toBe(expectedDescription);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', await page.title());
  await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute('content', await page.title());
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', description!);
  await expect(page.locator('meta[name="twitter:description"]')).toHaveAttribute('content', description!);
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', 'JJH DIGITAL');
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', 'https://jjhdigital.com');
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
  const image = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(image).toMatch(/^https:\/\/jjhdigital\.com\/opengraph-image/);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', image!);
  await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute('content', 'JJH DIGITAL | AI Studio');
  await expect(page.locator('meta[name="twitter:image:alt"]')).toHaveAttribute('content', 'JJH DIGITAL | AI Studio');

  const schema = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(schema['@context']).toBe('https://schema.org');
  const organization = schema['@graph'].find((node: { '@type': string }) => node['@type'] === 'Organization');
  const website = schema['@graph'].find((node: { '@type': string }) => node['@type'] === 'WebSite');
  expect(organization.description).toBe(description);
  expect(organization.founder).toBeUndefined();
  expect(schema['@graph'].some((node: { '@type': string }) => node['@type'] === 'Person')).toBe(false);
  expect(organization).toMatchObject({
    name: 'JJH DIGITAL', legalName: 'JJH DIGITAL LLC', alternateName: 'JJH DIGITAL LLC',
    url: 'https://jjhdigital.com', email: 'jake@jjhdigital.com',
  });
  expect(website).toMatchObject({
    name: 'JJH DIGITAL', alternateName: 'JJH DIGITAL LLC', url: 'https://jjhdigital.com',
    publisher: { '@id': organization['@id'] },
  });
  const robots = await request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain('Allow: /');
  expect(await robots.text()).toContain('Sitemap: https://jjhdigital.com/sitemap.xml');
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  const sitemapXml = await sitemap.text();
  expect(sitemapXml).toContain('<loc>https://jjhdigital.com</loc>');
  expect(sitemapXml).toContain('<loc>https://jjhdigital.com/models</loc>');
  expect(sitemapXml).toContain('<loc>https://jjhdigital.com/papers</loc>');
  expect(sitemapXml).not.toContain('/design-lab/buttons');
  expect(sitemapXml).not.toContain('vercel.app');
});

test('the temporary button lab is marked noindex', async ({ page }) => {
  const response = await page.goto('/design-lab/buttons');
  expect(response?.status()).toBe(200);
  const robots = await page.locator('meta[name="robots"]').getAttribute('content');
  expect(robots).toMatch(/noindex/i);
  expect(robots).toMatch(/nofollow/i);
});
