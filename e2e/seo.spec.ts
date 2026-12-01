import { expect, test } from '@playwright/test';

test.use({ javaScriptEnabled: false });

test('company and founder identity are crawlable with consistent search and share metadata', async ({ page, request }) => {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  expect(response?.headers()['x-robots-tag'] ?? '').not.toMatch(/noindex/i);
  for (const directive of await page.locator('meta[name="robots"], meta[name="googlebot"]').all()) {
    expect(await directive.getAttribute('content')).not.toMatch(/noindex/i);
  }
  await expect(page).toHaveTitle('JJH DIGITAL LLC | Jake Harris');
  await expect(page.locator('head > title')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://jjhdigital.com');
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('JJH DIGITAL LLC');
  await expect(page.locator('.wordmark-type')).toHaveText('JJH DIGITAL LLC');
  await expect(page.getByRole('link', { name: 'Jake Harris', exact: true })).toHaveAttribute('href', 'https://jakejh.com/about/');
  await expect(page.locator('.letterhead-note p')).toHaveText(
    'Founded by Jake Harris in Chicago, JJH DIGITAL LLC builds AI and agent systems, ' +
    'local LLM inference infrastructure, and full-stack Next.js web products.'
  );
  await expect(page.locator('.letterhead-nav a')).toHaveCount(3);
  await expect(page.getByRole('link', { name: 'Services', exact: true })).toHaveAttribute('href', '/services');
  await expect(page.getByRole('link', { name: 'Work', exact: true })).toHaveAttribute('href', '/work');
  await expect(page.getByRole('link', { name: 'About', exact: true })).toHaveAttribute('href', '/about');

  const description = await page.locator('meta[name="description"]').getAttribute('content');
  expect(description).toContain('Jake Harris');
  expect(description).toContain('JJH DIGITAL LLC');
  expect(description).toBe(
    'Founded by Jake Harris in Chicago, JJH DIGITAL LLC builds AI and agent systems, ' +
    'local LLM inference infrastructure, and full-stack Next.js web products.'
  );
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

  const schema = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(schema['@context']).toBe('https://schema.org');
  const organization = schema['@graph'].find((node: { '@type': string }) => node['@type'] === 'Organization');
  const website = schema['@graph'].find((node: { '@type': string }) => node['@type'] === 'WebSite');
  expect(organization.description).toBe(description);
  expect(organization).toMatchObject({
    name: 'JJH DIGITAL', legalName: 'JJH DIGITAL LLC', alternateName: 'JJH DIGITAL LLC',
    url: 'https://jjhdigital.com', email: 'jake@jjhdigital.com',
    founder: {
      '@type': 'Person',
      '@id': 'https://jakejh.com/#person',
      name: 'Jake Harris',
      url: 'https://jakejh.com/about/',
      sameAs: [
        'https://github.com/jakejharris',
        'https://huggingface.co/jakejharris',
        'https://www.linkedin.com/in/jakejh/',
        'https://x.com/jakeharrisdev',
      ],
    },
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
  const sitemapText = await sitemap.text();
  for (const loc of [
    'https://jjhdigital.com',
    'https://jjhdigital.com/services',
    'https://jjhdigital.com/work',
    'https://jjhdigital.com/work/apres-surf-club',
    'https://jjhdigital.com/work/adventure-genie',
    'https://jjhdigital.com/work/jspark3',
    'https://jjhdigital.com/about',
  ]) {
    expect(sitemapText).toContain(`<loc>${loc}</loc>`);
  }
  expect(sitemapText).toContain('<lastmod>');
  expect(sitemapText).not.toContain('vercel.app');
});

const subpages = [
  {
    path: '/services',
    canonical: 'https://jjhdigital.com/services',
    heading: 'Services',
    schemaType: 'ItemList',
  },
  {
    path: '/work',
    canonical: 'https://jjhdigital.com/work',
    heading: 'Work',
    schemaType: 'CollectionPage',
  },
  {
    path: '/work/apres-surf-club',
    canonical: 'https://jjhdigital.com/work/apres-surf-club',
    heading: 'Apres Surf Club',
    schemaType: 'Article',
  },
  {
    path: '/work/adventure-genie',
    canonical: 'https://jjhdigital.com/work/adventure-genie',
    heading: 'AdventureGenie',
    schemaType: 'Article',
  },
  {
    path: '/work/jspark3',
    canonical: 'https://jjhdigital.com/work/jspark3',
    heading: 'JSPARK3',
    schemaType: 'Article',
  },
  {
    path: '/about',
    canonical: 'https://jjhdigital.com/about',
    heading: 'About JJH DIGITAL LLC',
    schemaType: 'AboutPage',
  },
];

for (const route of subpages) {
  test(`${route.path} is crawlable with unique metadata, canonical, and JSON-LD`, async ({ page }) => {
    const response = await page.goto(route.path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(route.heading);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', route.canonical);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', route.canonical);

    const title = await page.title();
    expect(title.length).toBeGreaterThan(10);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', title);
    await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute('content', title);

    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description?.length).toBeGreaterThan(40);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', description!);
    await expect(page.locator('meta[name="twitter:description"]')).toHaveAttribute('content', description!);

    const schema = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
    expect(schema['@context']).toBe('https://schema.org');
    expect(schema['@graph'].some((node: { '@type': string }) => node['@type'] === route.schemaType)).toBe(true);
    expect(schema['@graph'].some((node: { '@type': string }) => node['@type'] === 'BreadcrumbList')).toBe(true);
  });
}

test('/about links to canonical founder profile and /work links to all three case studies', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByRole('link', { name: /Read Jake Harris's full bio/ })).toHaveAttribute(
    'href',
    'https://jakejh.com/about/',
  );

  await page.goto('/work');
  await expect(page.getByRole('link', { name: 'Apres Surf Club', exact: true })).toHaveAttribute('href', '/work/apres-surf-club');
  await expect(page.getByRole('link', { name: 'AdventureGenie', exact: true })).toHaveAttribute('href', '/work/adventure-genie');
  await expect(page.getByRole('link', { name: 'JSPARK3', exact: true })).toHaveAttribute('href', '/work/jspark3');
});
