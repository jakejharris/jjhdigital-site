import type { Metadata } from 'next';
import Link from 'next/link';
import { displayFont } from '@/app/fonts';
import SubpageShell from '@/components/SubpageShell';
import {
  absoluteUrl,
  breadcrumbNode,
  buildPageMetadata,
  founderPersonNode,
  jsonLd,
  organizationId,
  organizationNode,
  site,
} from '@/lib/site';

const title = 'About JJH DIGITAL LLC & Founder Jake Harris | Chicago';
const description =
  'JJH DIGITAL LLC is an independent engineering studio founded by Jake Harris in Chicago, focused on AI and agent systems, local LLM inference, and Next.js products.';

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: '/about',
});

const structuredData = jsonLd(
  organizationNode,
  founderPersonNode,
  breadcrumbNode([
    { name: site.name, path: '/' },
    { name: 'About', path: '/about' },
  ]),
  {
    '@type': 'AboutPage',
    '@id': `${absoluteUrl('/about')}#aboutpage`,
    url: absoluteUrl('/about'),
    name: title,
    description,
    mainEntity: { '@id': organizationId },
    about: { '@id': founderPersonNode['@id'] },
  },
);

export default function AboutPage() {
  return (
    <SubpageShell
      currentPath="/about"
      kicker={`Company · ${site.location.label}`}
      title="About JJH DIGITAL LLC"
      lead="An independent software studio founded by Jake Harris in Chicago, building AI systems, local LLM inference infrastructure, and full-stack Next.js web products."
      structuredData={structuredData}
    >
      <div className="sheet-sections">
        <section className="sheet-section">
          <h2 className={`sheet-heading ${displayFont.className}`}>How we work</h2>
          <p className="sheet-copy">
            JJH DIGITAL LLC is built on direct engineering ownership. Clients work directly with the person designing the architecture, writing the code, and measuring the results in production.
          </p>
          <p className="sheet-copy">
            Whether shipping a custom Next.js membership platform, an AI trip-planning engine, or a multi-node local inference cluster, the bias is toward clear systems that teams can actually own, inspect, and maintain.
          </p>
        </section>

        <section className="sheet-section">
          <h2 className={`sheet-heading ${displayFont.className}`}>Founder</h2>
          <p className="sheet-copy">
            Jake Harris is an AI researcher and full-stack engineer based in Chicago, focused on LLM inference, agent orchestration, and context engineering. Before founding JJH DIGITAL LLC, he co-founded AdventureGenie (scaled to 50,000 monthly active users and $3M in funding) and builds open local-inference recipes like JSPARK3.
          </p>
          <p className="sheet-action-row">
            <a href={site.founder.url}>Read Jake Harris&apos;s full bio on jakejh.com</a>
            <Link href="/work">View selected work</Link>
            <Link href="/services">View services</Link>
          </p>
        </section>

        <section className="sheet-section">
          <h2 className={`sheet-heading ${displayFont.className}`}>Elsewhere</h2>
          <ul className="sheet-list">
            <li>
              <a href="https://github.com/jakejharris">GitHub (jakejharris)</a>
            </li>
            <li>
              <a href="https://huggingface.co/jakejharris">Hugging Face (jakejharris)</a>
            </li>
            <li>
              <a href="https://www.linkedin.com/in/jakejh/">LinkedIn (in/jakejh)</a>
            </li>
            <li>
              <a href="https://x.com/jakeharrisdev">X (@jakeharrisdev)</a>
            </li>
          </ul>
        </section>
      </div>
    </SubpageShell>
  );
}
