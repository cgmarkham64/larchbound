import { Pill } from '../../Pill'
import { AddResupplyStopButton } from './AddResupplyStopButton'

/** From this many days, carrying all the food gets heavy enough to suggest a resupply. */
const RESUPPLY_SUGGESTED_DAYS = 7

type ResupplyOptionalCardProps = {
  tripDays: number
  /** Omitted for viewers — stops are waypoints on the shared route. */
  onAddStop?: () => void
}

/** Shown instead of the resupply planner until the route has a resupply stop. */
export function ResupplyOptionalCard({ tripDays, onAddStop }: ResupplyOptionalCardProps) {
  const longTrip = tripDays >= RESUPPLY_SUGGESTED_DAYS
  return (
    <div className="bg-surface border border-border rounded-lg p-[18px]">
      <div className="flex items-center gap-2 mb-2.5">
        <span className="font-mono text-label tracking-[0.16em] uppercase text-text-dim">Resupply</span>
        <Pill>Optional</Pill>
      </div>
      <p className="text-fine text-text-mid leading-relaxed">
        {longTrip
          ? `This trip is ${tripDays} days — a resupply stop means carrying less food at a time.`
          : 'Most trips under a week carry all their food, so you can skip this.'}
        {' '}Add a stop if you'll pick up a box or shop along the way; it goes on the Route map as a waypoint.
      </p>
      {onAddStop && <div className="mt-3"><AddResupplyStopButton onClick={onAddStop} /></div>}
    </div>
  )
}
