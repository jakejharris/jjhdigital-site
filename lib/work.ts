export interface CaseStudySection {
  heading: string;
  paragraphs: string[];
}

export interface CaseStudy {
  slug: string;
  name: string;
  headline: string;
  metaTitle: string;
  metaDescription: string;
  summary: string;
  category: string;
  period: string;
  lastModified: string;
  stack: string[];
  outcomes: string[];
  sections: CaseStudySection[];
  liveUrl?: string;
  liveLabel?: string;
  technicalUrl: string;
  technicalLabel: string;
}

export const caseStudies: readonly CaseStudy[] = [
  {
    slug: 'apres-surf-club',
    name: 'Apres Surf Club',
    headline: 'A custom membership and commerce platform for a growing surf community.',
    metaTitle: 'Apres Surf Club: Community Membership Platform | JJH DIGITAL LLC',
    metaDescription:
      'How JJH DIGITAL LLC built Apres Surf Club: brand system, Next.js front end, Firebase authentication, direct Stripe commerce, and Sanity CMS.',
    summary:
      'Custom brand identity, on-site membership accounts, direct Stripe commerce, and a Sanity CMS built for a surf community that outgrew templates.',
    category: 'Membership & Commerce Platform',
    period: '2024',
    lastModified: '2026-12-01',
    stack: [
      'Next.js',
      'TypeScript',
      'Firebase Authentication & Firestore',
      'Stripe',
      'Sanity CMS',
      'Tailwind CSS',
    ],
    outcomes: [
      'Thousands of registered community members on one unified platform.',
      'Memberships and merchandise sold directly through Stripe without manual invoicing.',
      'Sub-two-second page loads across media-heavy galleries using WebP, ISR, and SWR caching.',
      'Editorial and member photo moderation managed directly in Sanity by the founder.',
    ],
    sections: [
      {
        heading: 'The problem',
        paragraphs: [
          'Apres Surf Club had an active community before it had a website. Founder Oliver wanted a digital home built around community and inclusivity rather than competition, capable of handling memberships, merchandise, member photography, and editorial content in one place.',
          'The club was growing faster than manual invoicing and group chats could support. Dropping a logo onto an off-the-shelf storefront template with a stack of plugins would have handled transactions while stripping away the brand.',
        ],
      },
      {
        heading: 'What we built',
        paragraphs: [
          'Brand first: before writing code, we ran discovery and visual system work covering palette, typography, and layout rules so every component and photo crop shared one identity.',
          'On-site membership and commerce: we paired Firebase Authentication with a custom front end for role-based member and admin access, persistent sessions, and editable profiles, then wired Stripe directly into the site for product presentation, cart, checkout, inventory, and recurring memberships.',
          'Client-owned publishing and speed: we modeled posts, products, and a moderated member photo gallery inside Sanity CMS with draft previews. To keep photography-heavy pages fast, we combined Next.js image optimization, route-level code splitting, incremental static regeneration, and stale-while-revalidate API caching.',
        ],
      },
      {
        heading: 'Outcome',
        paragraphs: [
          'The platform launched as the club\'s digital home and carried its growth to thousands of registered members. Memberships and merchandise transact automatically, pages hold sub-two-second load times, and the founder publishes updates and moderates galleries without engineering help.',
        ],
      },
    ],
    liveUrl: 'https://www.apressurf.club/',
    liveLabel: 'Visit apressurf.club',
    technicalUrl: 'https://jakejh.com/posts/apres-surf-club/',
    technicalLabel: 'Read the full technical write-up on jakejh.com',
  },
  {
    slug: 'adventure-genie',
    name: 'AdventureGenie',
    headline: 'An AI-assisted RV trip planning platform scaled to 50,000 monthly active users.',
    metaTitle: 'AdventureGenie: AI Trip Planning Platform | JJH DIGITAL LLC',
    metaDescription:
      'How Jake Harris co-founded and engineered AdventureGenie: 25,000+ campgrounds, NLP sentiment rankings, AI itineraries, and 50,000 monthly users.',
    summary:
      'Co-founded RV trip planning platform combining a 25,000+ campground database, NLP sentiment scoring, OpenAI-powered itineraries, and direct booking.',
    category: 'AI Product & Data Platform',
    period: '2021 to 2023',
    lastModified: '2026-12-01',
    stack: [
      'Python',
      'Flask',
      'TypeScript',
      'PUG',
      'NLP Sentiment Analysis',
      'OpenAI API',
    ],
    outcomes: [
      'Grew to 50,000 monthly active users across the United States.',
      'Secured $3M in investor funding and reached a $15M company valuation.',
      'Built a verified database of more than 25,000 campgrounds with proprietary GenieScore rankings.',
      'Over 60% of active users generated at least one AI itinerary with GenieWishes.',
    ],
    sections: [
      {
        heading: 'The problem',
        paragraphs: [
          'Planning an RV trip meant juggling dozens of browser tabs, inconsistent campground directories, and unreliable star ratings. Travelers spent hours cross-referencing routes, park quality, and local stops before they could book a single night.',
          'Co-founded by Jake Harris in September 2021, AdventureGenie set out to unify campground data, trustworthy rankings, itinerary planning, and booking into one accessible product.',
        ],
      },
      {
        heading: 'What we built',
        paragraphs: [
          'Data acquisition and rankings: we built ethical scraping, normalization, and verification pipelines to assemble more than 25,000 US campgrounds. On top of that dataset, we created GenieScore, an NLP sentiment-analysis system that evaluates review topics like cleanliness, noise, and staff to produce rankings aligned with real stays.',
          'AI trip planning and booking: using a Python/Flask backend and TypeScript front end, we launched GenieWishes with the OpenAI API to generate personalized daily itineraries, local stops, and weather-aware indoor or outdoor alternatives. Two-way reservation synchronization let travelers go from planning to booking without leaving the platform.',
        ],
      },
      {
        heading: 'Outcome',
        paragraphs: [
          'By November 2023, AdventureGenie served 50,000 monthly active users, had raised $3M in funding at a $15M valuation, and saw more than 60% of active users generating AI itineraries during trip planning.',
        ],
      },
    ],
    liveUrl: 'https://adventuregenie.com/',
    liveLabel: 'Visit adventuregenie.com',
    technicalUrl: 'https://jakejh.com/posts/ai-driven-trip-planning-with-ag/',
    technicalLabel: 'Read the full technical case study on jakejh.com',
  },
  {
    slug: 'jspark3',
    name: 'JSPARK3',
    headline: 'Local open-weight LLM inference across three networked NVIDIA DGX Sparks.',
    metaTitle: 'JSPARK3: Multi-Node Local LLM Inference Cluster | JJH DIGITAL LLC',
    metaDescription:
      'JSPARK3 is Jake Harris\'s public inference recipe for running 4-bit GLM-5.3 Flash across three NVIDIA DGX Sparks with reproducible speed measurements.',
    summary:
      'Public multi-node serving recipe for running open-weight GLM-5.3 Flash on three cabled NVIDIA DGX Sparks, with published weights and reproducible benchmarks.',
    category: 'LLM Inference Infrastructure',
    period: '2026',
    lastModified: '2026-12-01',
    stack: [
      'NVIDIA DGX Spark (3-node cluster)',
      'GLM-5.3 Flash (4-bit weights)',
      'Speculative Draft Decoding',
      'TensorFold Fork',
      'CUDA',
    ],
    outcomes: [
      '92.5 tokens/sec on a 5,543-token coding generation in v2.0.1 (single request, including time to first token).',
      '73.6 tokens/sec on 2,000-token prose replies with thinking disabled.',
      'Open, reproducible serving recipe and weights manifest published on GitHub and Hugging Face.',
      'Full local ownership of prompts, weights, and runtime with zero per-token API metering.',
    ],
    sections: [
      {
        heading: 'The problem',
        paragraphs: [
          'Teams that depend on hosted frontier APIs rent intelligence by the token under external rate limits, changing model behavior, and third-party data boundaries. Running capable open-weight models locally requires solving quantization, multi-node communication, prefill latency, and speculative decoding together.',
        ],
      },
      {
        heading: 'What we built',
        paragraphs: [
          'JSPARK3 is Jake Harris\'s public serving recipe for running GLM-5.3 Flash (4-bit weights with a speculative draft model) across three NVIDIA DGX Sparks cabled together. Built as a fork of TensorFold 0.3.6.2 (MIT) by Ash Hart on top of Taus Soe\'s GLM multi-stream foundation, disk-chain design, and CUDA image input, it turns local desktop-class cluster hardware into a fast private inference endpoint.',
          'Every release is published with exact hardware topology, software provenance, and measurement conditions so engineers can reproduce and verify the results instead of trusting opaque marketing numbers.',
        ],
      },
      {
        heading: 'Outcome',
        paragraphs: [
          'In JSPARK3 v2.0.1, the three-node cluster wrote a 5,543-token program at 92.5 tokens per second (counting time to first token) and generated 2,000-token prose replies at 73.6 tokens per second with thinking off. The full architecture, release history, and provenance live on jakejh.com, GitHub, and Hugging Face.',
        ],
      },
    ],
    liveUrl: 'https://github.com/jakejharris/jspark3',
    liveLabel: 'View code and recipe on GitHub',
    technicalUrl: 'https://jakejh.com/jspark3/',
    technicalLabel: 'Read the full architecture and benchmarks on jakejh.com',
  },
];

export function getCaseStudy(slug: string): CaseStudy | undefined {
  return caseStudies.find((study) => study.slug === slug);
}
