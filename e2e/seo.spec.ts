import { expect, test } from '@playwright/test';

test.use({ javaScriptEnabled: false });

const ROUTES = [
  {
    path: '/',
    title: 'JJH DIGITAL | AI Studio',
    description:
      'JJH DIGITAL is an AI studio. We design and build AI systems and the products around them.',
    canonical: 'https://jjhdigital.com',
    ogType: 'website',
    ogImagePattern: /^https:\/\/jjhdigital\.com\/opengraph-image/,
    ogAlt: 'JJH DIGITAL | AI Studio',
  },
  {
    path: '/models',
    title: 'Models | JJH DIGITAL',
    description:
      'Model releases, open-weights evaluations, and custom inference systems from JJH DIGITAL.',
    canonical: 'https://jjhdigital.com/models',
    ogType: 'website',
    ogImagePattern: /^https:\/\/jjhdigital\.com\/models\/opengraph-image/,
    ogAlt: 'Models | JJH DIGITAL',
  },
  {
    path: '/papers',
    title: 'Papers | JJH DIGITAL',
    description:
      'Research from JJH DIGITAL on the query-blind memory-quality frontier. Context Folding achieves 8x KV compression on Qwen2.5-3B at 16K without retraining.',
    canonical: 'https://jjhdigital.com/papers',
    ogType: 'website',
    ogImagePattern: /^https:\/\/jjhdigital\.com\/papers\/opengraph-image/,
    ogAlt: 'Research Papers | JJH DIGITAL',
  },
  {
    path: '/papers/context-folding',
    title: 'Context Folding Compresses KV Caches | JJH DIGITAL',
    description:
      'Context Folding compresses the Qwen2.5-3B KV cache 8x at 16K without retraining. Explore six query-blind tests and four-Spark serving results for ERNIE-5.5.',
    canonical: 'https://jjhdigital.com/papers/context-folding',
    ogType: 'article',
    ogImagePattern: /^https:\/\/jjhdigital\.com\/papers\/context-folding\/opengraph-image/,
    ogAlt: 'Context Folding Compresses KV Caches | JJH DIGITAL',
  },
] as const;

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
  await expect(page.locator('meta[name="twitter:site"]')).toHaveAttribute('content', '@jakeharrisdev');
  await expect(page.locator('meta[name="twitter:creator"]')).toHaveAttribute('content', '@jakeharrisdev');

  const schema = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(schema['@context']).toBe('https://schema.org');
  const organization = schema['@graph'].find((node: { '@type': string }) => node['@type'] === 'Organization');
  const website = schema['@graph'].find((node: { '@type': string }) => node['@type'] === 'WebSite');
  const person = schema['@graph'].find((node: { '@type': string }) => node['@type'] === 'Person');

  expect(organization.description).toBe(description);
  expect(organization).toMatchObject({
    '@id': 'https://jjhdigital.com/#organization',
    name: 'JJH DIGITAL',
    legalName: 'JJH DIGITAL LLC',
    alternateName: 'JJH DIGITAL LLC',
    url: 'https://jjhdigital.com',
    email: 'jake@jjhdigital.com',
    founder: { '@id': 'https://jjhdigital.com/#founder' },
  });
  expect(organization.sameAs).toBeUndefined();
  expect(person).toMatchObject({
    '@id': 'https://jjhdigital.com/#founder',
    name: 'Jake Harris',
    identifier: 'https://orcid.org/0009-0004-4292-7223',
    sameAs: [
      'https://orcid.org/0009-0004-4292-7223',
      'https://github.com/jakejharris',
      'https://x.com/jakeharrisdev',
    ],
    worksFor: { '@id': 'https://jjhdigital.com/#organization' },
  });
  expect(website).toMatchObject({
    '@id': 'https://jjhdigital.com/#website',
    name: 'JJH DIGITAL',
    alternateName: 'JJH DIGITAL LLC',
    url: 'https://jjhdigital.com',
    publisher: { '@id': organization['@id'] },
  });

  const robots = await request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain('Allow: /');
  expect(await robots.text()).toContain('Sitemap: https://jjhdigital.com/sitemap.xml');

  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  const sitemapXml = await sitemap.text();
  for (const canonicalUrl of [
    'https://jjhdigital.com',
    'https://jjhdigital.com/models',
    'https://jjhdigital.com/papers',
    'https://jjhdigital.com/papers/context-folding',
  ]) {
    const escaped = canonicalUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    expect(sitemapXml).toMatch(
      new RegExp(`<url>\\s*<loc>${escaped}</loc>\\s*<lastmod>2026-12-10T00:00:00\\.000Z</lastmod>`),
    );
  }
  expect(sitemapXml).not.toContain('/design-lab/buttons');
  expect(sitemapXml).not.toContain('/design-lab/home-layout');
  expect(sitemapXml).not.toContain('vercel.app');
});

test('all public routes serve distinct editorial OG cards, Twitter metadata, and valid structured data', async ({
  page,
  request,
}) => {
  const seenOgImageUrls = new Set<string>();
  const seenAlts = new Set<string>();

  for (const route of ROUTES) {
    const response = await page.goto(route.path);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(route.title);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', route.canonical);

    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description).toBe(route.description);
    expect(description).not.toMatch(/[\u2013\u2014]/);

    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', route.title);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', route.description);
    await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', 'JJH DIGITAL');
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', route.canonical);
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', route.ogType);

    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
    await expect(page.locator('meta[name="twitter:site"]')).toHaveAttribute('content', '@jakeharrisdev');
    await expect(page.locator('meta[name="twitter:creator"]')).toHaveAttribute('content', '@jakeharrisdev');
    await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute('content', route.title);
    await expect(page.locator('meta[name="twitter:description"]')).toHaveAttribute('content', route.description);

    const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content');
    const twitterImage = await page.locator('meta[name="twitter:image"]').getAttribute('content');
    expect(ogImage).toMatch(route.ogImagePattern);
    expect(twitterImage).toBe(ogImage);

    const ogAlt = await page.locator('meta[property="og:image:alt"]').getAttribute('content');
    const twitterAlt = await page.locator('meta[name="twitter:image:alt"]').getAttribute('content');
    expect(ogAlt).toBe(route.ogAlt);
    expect(twitterAlt).toBe(route.ogAlt);
    expect(ogAlt).not.toMatch(/[\u2013\u2014]/);

    seenOgImageUrls.add(ogImage!);
    seenAlts.add(ogAlt!);

    // Fetch the rendered PNG endpoint directly on the local server.
    const parsed = new URL(ogImage!);
    const imageRes = await request.get(`${parsed.pathname}${parsed.search}`);
    expect(imageRes.status(), `OG image status for ${route.path}`).toBe(200);
    expect(imageRes.headers()['content-type']).toContain('image/png');
    const body = await imageRes.body();
    expect(body.byteLength, `OG image byte size for ${route.path}`).toBeGreaterThan(8_000);
    // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
    expect(body.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));

    // Verify subpage JSON-LD BreadcrumbList and schema types.
    const schema = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
    expect(schema['@context']).toBe('https://schema.org');
    const graph = schema['@graph'] as Array<Record<string, unknown>>;

    if (route.path === '/models') {
      expect(graph.some((n) => n['@type'] === 'CollectionPage')).toBe(true);
      const breadcrumb = graph.find((n) => n['@type'] === 'BreadcrumbList');
      expect(breadcrumb).toMatchObject({
        itemListElement: [
          { position: 1, name: 'JJH DIGITAL', item: 'https://jjhdigital.com' },
          { position: 2, name: 'Models', item: 'https://jjhdigital.com/models' },
        ],
      });
    }

    if (route.path === '/papers') {
      expect(graph.some((n) => n['@type'] === 'CollectionPage')).toBe(true);
      const breadcrumb = graph.find((n) => n['@type'] === 'BreadcrumbList');
      expect(breadcrumb).toMatchObject({
        itemListElement: [
          { position: 1, name: 'JJH DIGITAL', item: 'https://jjhdigital.com' },
          { position: 2, name: 'Papers', item: 'https://jjhdigital.com/papers' },
        ],
      });
    }

    if (route.path === '/papers/context-folding') {
      const article = graph.find((n) => n['@type'] === 'ScholarlyArticle');
      const person = graph.find((n) => n['@type'] === 'Person');
      const breadcrumb = graph.find((n) => n['@type'] === 'BreadcrumbList');
      expect(article).toMatchObject({
        headline: 'Context Folding Compresses KV Caches',
        description: route.description,
        author: { '@id': 'https://jjhdigital.com/#founder' },
        publisher: { '@id': 'https://jjhdigital.com/#organization' },
        sameAs: [
          'https://doi.org/10.5281/zenodo.25174623',
          'https://zenodo.org/records/25174623/preview/context-folding.pdf',
          'https://github.com/jakejharris/context-folding',
        ],
      });
      expect(person).toMatchObject({
        '@id': 'https://jjhdigital.com/#founder',
        name: 'Jake Harris',
        identifier: 'https://orcid.org/0009-0004-4292-7223',
      });
      expect(breadcrumb).toMatchObject({
        itemListElement: [
          { position: 1, name: 'JJH DIGITAL', item: 'https://jjhdigital.com' },
          { position: 2, name: 'Papers', item: 'https://jjhdigital.com/papers' },
          { position: 3, name: 'Context Folding', item: 'https://jjhdigital.com/papers/context-folding' },
        ],
      });
    }
  }

  expect(seenOgImageUrls.size).toBe(ROUTES.length);
  expect(seenAlts.size).toBe(ROUTES.length);
});
