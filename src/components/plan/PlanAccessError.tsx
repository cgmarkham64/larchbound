import { Link } from '@tanstack/react-router'
import { BearJailIllustration } from './BearJailIllustration'
import type { PlanLoadFailure } from './planWizard.helpers'

const COPY: Record<PlanLoadFailure, { title: string; body: string }> = {
  forbidden: {
    title: 'Looks like you got uninvited',
    body: "You no longer have access to this trip. If you think this is a mistake, contact the trip owner — they'll know what to do.",
  },
  'not-found': {
    title: "This trip isn't here anymore",
    body: 'It may have been deleted, or the link is out of date. Your other trips are still on the Trips page.',
  },
  error: {
    title: 'Something scared us off the trail',
    body: 'We hit an unexpected snag loading this trip. Try refreshing the page to get back on track.',
  },
}

export function PlanAccessError({ failure }: { failure: PlanLoadFailure }) {
  const { title, body } = COPY[failure]
  return (
    <div className="flex h-full items-center justify-center w-full">
      <div className="text-center max-w-xs px-6">
        <BearJailIllustration />
        <div className="font-heading text-[17px] font-extrabold text-text mb-2">{title}</div>
        <p className="text-body text-text-mid leading-relaxed">{body}</p>
        {failure === 'not-found' && (
          <Link to="/trips" className="btn btn-primary mt-4 inline-flex">Back to Trips</Link>
        )}
      </div>
    </div>
  )
}
