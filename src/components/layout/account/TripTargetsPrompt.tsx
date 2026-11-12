import { useState } from 'react'
import { MACRO_LABELS } from '../../../lib/macroTargets'
import type { TripTargetsCandidate, TripTargetsUpdate } from './useTripTargetsUpdate'

function CandidateRow({ candidate, newDefaults, checked, onToggle }: {
  candidate: TripTargetsCandidate
  newDefaults: TripTargetsUpdate['newDefaults']
  checked: boolean
  onToggle: () => void
}) {
  return (
    <label className="flex items-start gap-2.5 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={onToggle} className="mt-0.5 w-4 h-4 accent-amber" />
      <span className="flex flex-col gap-0.5 min-w-0">
        <span className="text-body-sm text-text truncate">{candidate.title}</span>
        <span className="font-mono text-label text-text-dim">
          {candidate.fields.map(key =>
            `${MACRO_LABELS[key]} ${candidate.targets[key]} → ${newDefaults?.[key]?.trim() || 'none'}`,
          ).join(' · ')}
        </span>
      </span>
    </label>
  )
}

/** Shown after a macro-default change reaches upcoming trips that set their own. */
export function TripTargetsPrompt({ update }: { update: TripTargetsUpdate }) {
  const { candidates, newDefaults, applying, error, apply, dismiss } = update
  const [unchecked, setUnchecked] = useState<Set<string>>(new Set())
  if (candidates.length === 0) return null

  const selected = candidates.map(c => c.tripId).filter(id => !unchecked.has(id))
  const toggle = (id: string) => setUnchecked(prev => {
    const next = new Set(prev)
    if (!next.delete(id)) next.add(id)
    return next
  })
  const count = candidates.length

  return (
    <div role="region" aria-label="Update trip targets" className="border border-amber-border bg-amber-dim rounded-sm p-3 flex flex-col gap-3">
      <p className="text-body-sm text-text m-0">
        Trips using your defaults are updated. {count === 1 ? 'This upcoming trip has' : `These ${count} upcoming trips have`} their
        own targets — switch {count === 1 ? 'it' : 'them'} to your new defaults?
      </p>
      <div className="flex flex-col gap-2">
        {candidates.map(c => (
          <CandidateRow key={c.tripId} candidate={c} newDefaults={newDefaults} checked={!unchecked.has(c.tripId)} onToggle={() => toggle(c.tripId)} />
        ))}
      </div>
      {error && <p className="font-mono text-caption text-red m-0">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn btn-primary btn-sm" disabled={applying || selected.length === 0} onClick={() => void apply(selected)}>
          {applying ? 'Updating…' : `Update ${selected.length === 1 ? '1 trip' : `${selected.length} trips`}`}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={applying} onClick={dismiss}>
          Keep their own
        </button>
      </div>
    </div>
  )
}
