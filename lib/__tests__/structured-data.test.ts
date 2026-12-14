import { describe, expect, it } from 'vitest';
import { site } from '@/lib/site';
import {
  SITE_IDS,
  breadcrumbList,
  founderPersonNode,
  organizationNode,
  serializeJsonLd,
} from '@/lib/structured-data';

describe('structured-data helpers', () => {
  it('links organization and founder nodes with consistent @id references and ORCID', () => {
    const org = organizationNode();
    const person = founderPersonNode();

    expect(org['@id']).toBe(SITE_IDS.organization);
    expect(org.founder).toEqual({ '@id': SITE_IDS.founder });
    expect('sameAs' in org).toBe(false);

    expect(person['@id']).toBe(SITE_IDS.founder);
    expect(person.name).toBe('Jake Harris');
    expect(person.identifier).toBe('https://orcid.org/0009-0004-4292-7223');
    expect(person.sameAs).toEqual([
      site.founder.orcidUrl,
      site.founder.githubUrl,
      site.founder.xUrl,
    ]);
    expect(person.worksFor).toEqual({ '@id': SITE_IDS.organization });
  });

  it('builds 1-indexed BreadcrumbList items and escapes script-breaking characters', () => {
    const list = breadcrumbList('https://jjhdigital.com/papers/context-folding', [
      { name: 'JJH DIGITAL', item: 'https://jjhdigital.com' },
      { name: 'Papers', item: 'https://jjhdigital.com/papers' },
      { name: 'Context Folding', item: 'https://jjhdigital.com/papers/context-folding' },
    ]);

    expect(list['@type']).toBe('BreadcrumbList');
    expect(list.itemListElement).toHaveLength(3);
    expect(list.itemListElement[0].position).toBe(1);
    expect(list.itemListElement[2]).toEqual({
      '@type': 'ListItem',
      position: 3,
      name: 'Context Folding',
      item: 'https://jjhdigital.com/papers/context-folding',
    });

    expect(serializeJsonLd({ text: '</script>' })).toBe('{"text":"\\u003c/script>"}');
  });
});
