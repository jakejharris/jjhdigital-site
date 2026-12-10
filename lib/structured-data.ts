import { site } from '@/lib/site';

export const SITE_IDS = {
  website: `${site.url}/#website`,
  organization: `${site.url}/#organization`,
  founder: `${site.url}/#founder`,
} as const;

export function organizationNode() {
  return {
    '@type': 'Organization',
    '@id': SITE_IDS.organization,
    name: site.name,
    legalName: site.legalName,
    alternateName: site.legalName,
    url: site.url,
    description: site.description,
    email: site.email,
    sameAs: [site.githubUrl, site.xUrl],
    founder: { '@id': SITE_IDS.founder },
  };
}

export function founderPersonNode() {
  return {
    '@type': 'Person',
    '@id': SITE_IDS.founder,
    name: site.founder.name,
    identifier: site.founder.orcidUrl,
    sameAs: [site.founder.orcidUrl, site.founder.githubUrl, site.founder.xUrl],
    worksFor: { '@id': SITE_IDS.organization },
  };
}

export type BreadcrumbItem = {
  name: string;
  item: string;
};

export function breadcrumbList(pageUrl: string, items: readonly BreadcrumbItem[]) {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${pageUrl}#breadcrumb`,
    itemListElement: items.map((entry, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: entry.name,
      item: entry.item,
    })),
  };
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
