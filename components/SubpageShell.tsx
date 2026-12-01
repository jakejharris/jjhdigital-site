import type { ReactNode } from 'react';
import Link from 'next/link';
import { displayFont } from '@/app/fonts';
import EmailCopy from '@/components/EmailCopy';
import { site } from '@/lib/site';

interface SubpageShellProps {
  currentPath: '/services' | '/work' | '/about';
  kicker?: string;
  title: string;
  lead: string;
  structuredData?: string;
  children: ReactNode;
}

export default function SubpageShell({
  currentPath,
  kicker,
  title,
  lead,
  structuredData,
  children,
}: SubpageShellProps) {
  return (
    <main className="letterhead">
      {structuredData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: structuredData }}
        />
      )}
      <div className="sheet">
        <header className="sheet-header">
          <Link href="/" className={`sheet-brand ${displayFont.className}`}>
            {site.name}
            <span className="sheet-brand-llc"> LLC</span>
          </Link>
          <nav className="sheet-nav" aria-label="Primary">
            {site.navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={currentPath === item.href ? 'page' : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </header>

        <article className="sheet-body">
          <header className="sheet-intro">
            {kicker && <p className="sheet-kicker">{kicker}</p>}
            <h1 className={`sheet-title ${displayFont.className}`}>{title}</h1>
            <p className="sheet-lead">{lead}</p>
          </header>

          {children}

          <section className="sheet-section sheet-contact" aria-labelledby="sheet-contact-heading">
            <h2 id="sheet-contact-heading" className={`sheet-heading ${displayFont.className}`}>
              Start a conversation
            </h2>
            <p className="sheet-copy">
              Based in {site.location.label}. Write directly with what you are building, your timeline, and where you need leverage.
            </p>
            <div className="sheet-contact-action">
              <EmailCopy email={site.email} />
            </div>
          </section>
        </article>

        <footer className="sheet-footer">
          <p>
            {site.legalName} · {site.location.label}
          </p>
          <p className="sheet-footer-links">
            <Link href="/">Letterhead</Link>
            <a href={site.founder.url}>{site.founder.name}</a>
          </p>
        </footer>
      </div>
    </main>
  );
}
