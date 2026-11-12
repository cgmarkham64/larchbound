/** Copy and shared styles for the public LandingPage. */

/** Mirrors PER_USER_MONTHLY_LIMIT in server/src/services/aiUsageService.ts — keep the two in step. */
export const AI_REQUESTS_PER_MONTH = 20

/** Larger, sentence-case CTAs than the app's uppercase `.btn` — the landing page sells, the app works. */
export const CTA_PRIMARY =
  'inline-flex items-center justify-center min-h-12 px-5.5 rounded-lg bg-amber text-bg text-body-lg font-semibold no-underline hover:bg-amber-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber'
export const CTA_SECONDARY =
  'inline-flex items-center justify-center min-h-12 px-5.5 rounded-lg border border-border-mid text-text text-body-lg font-semibold no-underline hover:border-text-dim transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber'

/** Mono eyebrow label above section headings. */
export const EYEBROW = 'm-0 font-mono text-caption tracking-[0.14em] uppercase'

export type FeatureSceneKind = 'plan' | 'pack' | 'go' | 'remember'

export interface Feature {
  scene: FeatureSceneKind
  step: string
  title: string
  body: string
  bullets: string[]
}

export const FEATURES: Feature[] = [
  {
    scene: 'plan',
    step: '01 — Plan',
    title: 'One plan, seven stages',
    body: 'Route, Weather, Permits, Food, Gear, Depart, Journal. Each stage has its own checklist, your progress autosaves, and you can see how ready the trip is at a glance.',
    bullets: [
      'Import a GPX route and get waypoints, water sources and an elevation profile',
      '10-day forecast and climate normals, checked against your weather tolerances',
      'AI permit scan finds the permits for your route area and their booking dates',
    ],
  },
  {
    scene: 'pack',
    step: '02 — Pack',
    title: "Know what's on your back",
    body: "Build a food plan with real nutrition numbers and a gear loadout with real weights, so you're not guessing at the trailhead.",
    bullets: [
      "Plan each day's meals against your calorie and macro targets",
      'Keep a gear closet and save loadouts for different trip types',
      'See food and pack weight before you load the car',
    ],
  },
  {
    scene: 'go',
    step: '03 — Go',
    title: 'Bring your people along',
    body: 'Share a trip with the people hiking it. They see the route, the plan and the dates, and anyone they add to the journal gets an invite.',
    bullets: [
      'Planned route and recorded GPX tracks on one map',
      'Invite trip partners to plan with you',
      'Departure checklist so nothing gets left on the counter',
    ],
  },
  {
    scene: 'remember',
    step: '04 — Remember',
    title: 'A logbook that writes itself',
    body: 'Keep a day-by-day journal of miles, elevation, weather, wildlife and who you were with. Snap your paper trail journal and AI types it up for you.',
    bullets: [
      'Scan a handwritten page into a journal entry',
      'Log wildlife sightings and trail companions',
      "Every trip you've done, searchable by miles, gain and date",
    ],
  },
]

export interface FaqItem {
  question: string
  answer: string
}

export const FAQ: FaqItem[] = [
  {
    question: "What's the closed beta?",
    answer:
      'LarchBound is open to a small group of hikers right now, so rough edges get fixed on real trips. Spots open in rounds. If the beta is full, check back soon.',
  },
  {
    question: 'What does it cost?',
    answer: 'Nothing. LarchBound is free during the beta, with no card and no catch.',
  },
  {
    question: 'Does it work on my phone?',
    answer:
      'Not well yet. LarchBound is built for a laptop or desktop right now. A proper phone experience is on the roadmap.',
  },
  {
    question: 'Can I get my data out?',
    answer: "Not yet. PDF export of each trip is coming soon, so you'll have everything you need offline.",
  },
  {
    question: "Can I trust the AI's permit info?",
    answer:
      'Use it to find what to look into, not as the final answer. Every result links to its source, and you should confirm dates and rules with the managing agency before you go.',
  },
]

/** A run of quote text; `{ em }` runs are emphasised (amber) on the page. */
export type QuoteSegment = string | { em: string }

/**
 * The builder's note, in the builder's own words — deliberately not AI-written.
 * Set to null to hide the section.
 */
export const BUILDER_NOTE: { quote: QuoteSegment[]; attribution: string } | null = {
  quote: [
    'I built LarchBound to be the tool ',
    { em: 'I wanted' },
    ': one place to organize and plan backpacking trips in the incredible wilderness areas of the United States. ' +
      'There are many tools out there for route planning and gear management, but none of them blended ',
    { em: 'everything' },
    ' I wanted into one place. I hope you find it as helpful as I do.',
  ],
  attribution: 'Cody Markham',
}
