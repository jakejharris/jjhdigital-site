import type { Metadata } from 'next';

const siteUrl = 'https://jjhdigital.com';
const founderUrl = 'https://jakejh.com/about/';
const founderId = 'https://jakejh.com/#person';

export const site = {
  name: 'JJH DIGITAL',
  legalName: 'JJH DIGITAL LLC',
  url: siteUrl,
  title: 'JJH DIGITAL LLC | Jake Harris',
  description:
    'Founded by Jake Harris in Chicago, JJH DIGITAL LLC builds AI and agent systems, local LLM inference infrastructure, and full-stack Next.js web products.',
  email: 'jake@jjhdigital.com',
  location: {
    city: 'Chicago',
    region: 'IL',
    country: 'US',
    label: 'Chicago, Illinois',
  },
  founder: {
    id: founderId,
    name: 'Jake Harris',
    url: founderUrl,
    jobTitle: 'Founder & AI Researcher',
    sameAs: [
      'https://github.com/jakejharris',
      'https://huggingface.co/jakejharris',
      'https://www.linkedin.com/in/jakejh/',
      'https://x.com/jakeharrisdev',
    ],
  },
  navigation: [
    { href: '/services', label: 'Services' },
    { href: '/work', label: 'Work' },
    { href: '/about', label: 'About' },
  ],
} as const;

export const websiteId = `${site.url}/#website`;
export const organizationId = `${site.url}/#organization`;

export const founderPersonNode = {
  '@type': 'Person',
  '@id': site.founder.id,
  name: site.founder.name,
  url: site.founder.url,
  sameAs: [...site.founder.sameAs],
};

export const organizationNode = {
  '@type': 'Organization',
  '@id': organizationId,
  name: site.name,
  legalName: site.legalName,
  alternateName: site.legalName,
  url: site.url,
  description: site.description,
  email: site.email,
  address: {
    '@type': 'PostalAddress',
    addressLocality: site.location.city,
    addressRegion: site.location.region,
    addressCountry: site.location.country,
  },
  founder: founderPersonNode,
};

export const websiteNode = {
  '@type': 'WebSite',
  '@id': websiteId,
  name: site.name,
  alternateName: site.legalName,
  url: site.url,
  publisher: { '@id': organizationId },
};

export function absoluteUrl(path: string): string {
  if (!path || path === '/') return site.url;
  return `${site.url}${path.startsWith('/') ? path : `/${path}`}`;
}

export function buildPageMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  const url = absoluteUrl(path);
  return {
    title,
    description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title,
      description,
      siteName: site.name,
      url,
      type: 'website',
      locale: 'en_US',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export function breadcrumbNode(items: Array<{ name: string; path: string }>) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function jsonLd(...nodes: object[]): string {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': nodes,
  }).replace(/</g, '\\u003c');
}
