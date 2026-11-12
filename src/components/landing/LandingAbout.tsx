import type { ReactNode } from 'react'
import { BrandMark } from '../ui/BrandMark'
import { AI_REQUESTS_PER_MONTH, BUILDER_NOTE, EYEBROW, type QuoteSegment } from './landing.constants'

/** The "how it treats you" part of the landing page: AI use, data, and the builder's note. */
export function LandingAbout() {
  return (
    <>
      <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-24 grid gap-6 md:grid-cols-2">
        <InfoCard eyebrow="Where AI shows up" eyebrowClass="text-sky" title="A helpful start, never the final word">
          Four features use Claude, by Anthropic: the permit scan, permit lookup, gear catalog lookup and journal
          page scan. AI only runs when you press the button, and each person gets {AI_REQUESTS_PER_MONTH} AI requests
          a month during the beta. Permit info is a starting point, so always confirm with the land agency.
        </InfoCard>
        <InfoCard eyebrow="Your data" eyebrowClass="text-pine" title="Your trips stay yours">
          Trips are private until you share them with someone. When you use an AI feature, only what that request
          needs (a route area, a piece of gear, a journal photo) is sent. Your data will never be sold.
        </InfoCard>
      </section>

      {BUILDER_NOTE && (
        <section className="w-full max-w-3xl mx-auto px-4 sm:px-6 pt-24">
          <figure className="m-0 flex flex-col items-center gap-5 text-center">
            <BrandMark variant="glyph" className="h-10 w-auto" />
            <blockquote className="m-0 font-heading font-semibold text-h3 sm:text-h2 leading-snug text-text">
              {BUILDER_NOTE.quote.map(renderSegment)}
            </blockquote>
            <figcaption className={`${EYEBROW} text-text-dim`}>— {BUILDER_NOTE.attribution}</figcaption>
          </figure>
        </section>
      )}
    </>
  )
}

function renderSegment(segment: QuoteSegment, i: number) {
  if (typeof segment === 'string') return segment
  return <em key={i} className="not-italic text-amber">{segment.em}</em>
}

function InfoCard({ eyebrow, eyebrowClass, title, children }: {
  eyebrow: string
  eyebrowClass: string
  title: string
  children: ReactNode
}) {
  return (
    <div className="p-8 rounded-2xl border border-border bg-surface flex flex-col gap-3.5">
      <p className={`${EYEBROW} ${eyebrowClass}`}>{eyebrow}</p>
      <h3 className="m-0 font-heading font-bold text-h2 text-text">{title}</h3>
      <p className="m-0 text-body leading-relaxed text-text-mid">{children}</p>
    </div>
  )
}
