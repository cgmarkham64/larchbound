import type { PlanMeta } from './types'
import { getStatusTransition } from './statusTransition'
import { StatusTransitionButtons } from './StatusTransitionButtons'
import { fmtElevGain, fmtDist } from '../../lib/units'
import { useUnitSystem } from '../../hooks/useUnitSystem'
import { IconPencil } from '../icons'
import { OVERVIEW_COLUMN } from './planOverview.helpers'

// Trip facts shown under the title — the overview has no stage rail, so its
// snapshot lives here instead.
function TripFacts({ trip }: { trip: PlanMeta }) {
  const sys = useUnitSystem()
  const facts = [
    trip.dateRange !== '—' ? trip.dateRange : null,
    trip.days ? `${trip.days} days` : null,
    trip.miles != null ? fmtDist(trip.miles, sys) : null,
    trip.elevGainFt != null ? `${fmtElevGain(trip.elevGainFt, sys)} gain` : null,
  ].filter((f): f is string => f !== null)

  if (facts.length === 0) return null
  return (
    <div className="flex items-center gap-2 flex-wrap mt-1.5 font-mono text-label text-text-dim tabular-nums">
      {facts.map((f, i) => (
        <span key={f} className="inline-flex items-center gap-2">
          {i > 0 && <span className="w-[3px] h-[3px] rounded-full bg-text-dim" />}
          {f}
        </span>
      ))}
    </div>
  )
}

export function PlanOverviewHeader({ trip, totalDone, totalAll, tripStatus, isOwner, onStatusChange, onBackClick, onEditDetails }: {
  trip: PlanMeta
  totalDone: number
  totalAll: number
  tripStatus?: string
  isOwner?: boolean
  onStatusChange?: (newStatus: string) => void
  onBackClick: () => void
  onEditDetails?: () => void
}) {
  const { forward, canGoBack } = getStatusTransition(tripStatus, isOwner)

  return (
    <div className="px-8 py-6 border-b border-border bg-surface shrink-0">
      <div className={`${OVERVIEW_COLUMN} flex justify-between items-end gap-6 flex-wrap`}>
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 mb-1 font-mono text-label tracking-[0.16em] uppercase text-text-dim">
            {trip.location !== '—' && <span className="text-amber">{trip.location}</span>}
            <span>Plan overview</span>
            <span className="w-1 h-1 rounded-full bg-text-dim" />
            <span className="normal-case tracking-normal">auto-saved</span>
          </div>
          <div className="flex items-center gap-1.5">
            <h1 className="font-heading text-h1 font-extrabold tracking-[-0.005em] text-text">{trip.title}</h1>
            {onEditDetails && (
              <button
                type="button"
                onClick={onEditDetails}
                title="Edit trip details"
                aria-label="Edit trip details"
                className="w-7 h-7 flex items-center justify-center rounded text-text-dim bg-transparent border-none cursor-pointer hover:text-amber hover:bg-surface-2 transition-colors"
              >
                <IconPencil />
              </button>
            )}
          </div>
          <TripFacts trip={trip} />
        </div>
        <div className="flex items-end gap-3 shrink-0">
          {isOwner && (forward || canGoBack) && (
            <div className="flex items-center gap-2">
              <StatusTransitionButtons
                forward={forward}
                canGoBack={canGoBack}
                isOwner={isOwner}
                onStatusChange={onStatusChange}
                onBackClick={onBackClick}
              />
            </div>
          )}
          <div className="text-right">
            <div className="font-mono text-h2 font-bold text-amber leading-none tabular-nums">
              {totalDone}<span className="text-text-dim text-body-lg">/{totalAll}</span>
            </div>
            <div className="font-mono text-label tracking-[0.16em] uppercase text-text-dim mt-0.5">items done</div>
          </div>
        </div>
      </div>
    </div>
  )
}
