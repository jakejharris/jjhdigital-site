import type { Metadata } from 'next';
import Link from 'next/link';
import { displayFont } from '@/app/fonts';
import SubpageShell from '@/components/SubpageShell';
import {
  absoluteUrl,
  breadcrumbNode,
  buildPageMetadata,
  jsonLd,
  organizationId,
  organizationNode,
  site,
} from '@/lib/site';

const title = 'Services: AI Systems, LLM Inference & Next.js Engineering | JJH DIGITAL LLC';
const description =
  'JJH DIGITAL LLC builds production AI and agent systems, local and cluster LLM inference infrastructure, full-stack Next.js products, and technical advisory in Chicago.';

export const metadata: Metadata = buildPageMetadata({
  title,
  description,
  path: '/services',
});

const services = [
  {
    name: 'AI & Agent Systems',
    summary:
      'Production agent workflows, structured generation pipelines, tool orchestration, and evaluation harnesses built to run reliably under real user traffic.',
    details: [
      'Multi-step LLM workflows with schema validation, deterministic repair loops, and regression benchmarks.',
      'Domain-specific data pipelines, NLP ranking systems, and retrieval grounded in verified sources.',
      'Human-in-the-loop controls, observability, and cost/latency budgets from day one.',
    ],
  },
  {
    name: 'Local & Cluster LLM Inference',
    summary:
      'Private, open-weight model serving on local workstations and multi-node clusters when data ownership, predictable latency, or zero per-token metering matters.',
    details: [
      'Quantized open-weight serving, speculative draft decoding, and multi-node cluster tuning (including NVIDIA DGX Spark setups).',
      'Reproducible deployment recipes with measured throughput, time-to-first-token, and quality gates.',
      'Hybrid routing between local inference and hosted APIs when workloads need both.',
    ],
  },
  {
    name: 'Full-Stack Next.js Web Products',
    summary:
      'Custom web applications, membership platforms, and commerce systems engineered end-to-end with clean architecture and fast page loads.',
    details: [
      'Next.js, TypeScript, and React front ends paired with direct Stripe billing, authentication, and Postgres or Firestore.',
      'Headless CMS architectures (Sanity) with custom content models, moderation workflows, and draft previews.',
      'Performance-first engineering: semantic crawlable HTML, structured data, image optimization, and automated end-to-end testing.',
    ],
  },
  {
    name: 'Technical Advisory',
    summary:
      'Hands-on architecture reviews, build-versus-buy decisions, and engineering leadership for founders and technical teams shipping AI or web products.',
    details: [
      'Model selection, inference architecture, and hardware sizing before committing capital.',
      'Codebase audits focused on reliability, latency, and removing unnecessary complexity.',
      'Direct collaboration with founding teams from prototype to production launch.',
    ],
  },
] as const;

const structuredData = jsonLd(
  organizationNode,
  breadcrumbNode([
    { name: site.name, path: '/' },
    { name: 'Services', path: '/services' },
  ]),
  {
    '@type': 'ItemList',
    name: 'JJH DIGITAL LLC Services',
    url: absoluteUrl('/services'),
    itemListElement: services.map((service, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Service',
        name: service.name,
        description: service.summary,
        provider: { '@id': organizationId },
        areaServed: 'United States',
      },
    })),
  },
);

export default function ServicesPage() {
  return (
    <SubpageShell
      currentPath="/services"
      kicker="Capabilities"
      title="Services"
      lead="JJH DIGITAL LLC partners with founders and engineering teams to build AI systems, local LLM inference infrastructure, and full-stack web products."
      structuredData={structuredData}
    >
      <div className="sheet-sections">
        {services.map((service) => (
          <section key={service.name} className="sheet-section">
            <h2 className={`sheet-heading ${displayFont.className}`}>{service.name}</h2>
            <p className="sheet-copy">{service.summary}</p>
            <ul className="sheet-list">
              {service.details.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          </section>
        ))}

        <section className="sheet-section">
          <h2 className={`sheet-heading ${displayFont.className}`}>Selected work</h2>
          <p className="sheet-copy">
            See how these capabilities look in production across{' '}
            <Link href="/work/apres-surf-club">Apres Surf Club</Link>,{' '}
            <Link href="/work/adventure-genie">AdventureGenie</Link>, and{' '}
            <Link href="/work/jspark3">JSPARK3</Link>, or browse the{' '}
            <Link href="/work">full work index</Link>.
          </p>
        </section>
      </div>
    </SubpageShell>
  );
}
