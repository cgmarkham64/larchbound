import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { fetchTripTargets, resetTripTargets } from '../../../lib/planFood'
import { changedMacroKeys, isOverridden, type MacroKey } from '../../../lib/macroTargets'
import type { MacroTargets } from '../../../types/auth'
import { apiError } from './accountDialog.helpers'

/** An upcoming trip that kept its own value for a default that just changed. */
export interface TripTargetsCandidate {
  tripId: string
  title: string
  targets: MacroTargets
  /** The changed defaults this trip set differently. */
  fields: MacroKey[]
}

export function tripTargetsCandidates(
  trips: { tripId: string; title: string; targets: MacroTargets }[],
  before: MacroTargets | undefined,
  after: MacroTargets | undefined,
): TripTargetsCandidate[] {
  const changed = changedMacroKeys(before, after)
  return trips.flatMap(trip => {
    const fields = changed.filter(key => isOverridden(key, trip.targets, after))
    return fields.length > 0 ? [{ ...trip, fields }] : []
  })
}

async function loadCandidates(before: MacroTargets | undefined, after: MacroTargets | undefined) {
  if (changedMacroKeys(before, after).length === 0) return []
  try {
    return tripTargetsCandidates(await fetchTripTargets(), before, after)
  } catch {
    return [] // Only an offer — the defaults themselves saved, so a failed check just skips it.
  }
}

/**
 * After the account macro defaults change: trips that follow them update on
 * their own; upcoming trips with their own values are offered the new defaults.
 */
export function useTripTargetsUpdate() {
  const qc = useQueryClient()
  const [candidates, setCandidates] = useState<TripTargetsCandidate[]>([])
  const [newDefaults, setNewDefaults] = useState<MacroTargets | undefined>()
  const [applying, setApplying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function check(before: MacroTargets | undefined, after: MacroTargets | undefined) {
    setCandidates(await loadCandidates(before, after))
    setNewDefaults(after)
    setError(null)
  }

  async function apply(tripIds: string[]) {
    const chosen = candidates.filter(c => tripIds.includes(c.tripId))
    const fields = [...new Set(chosen.flatMap(c => c.fields))]
    if (chosen.length === 0) { setCandidates([]); return }
    setApplying(true)
    setError(null)
    try {
      await resetTripTargets(chosen.map(c => c.tripId), fields)
      await qc.invalidateQueries({ queryKey: ['myFood'] })
      setCandidates([])
    } catch (err: unknown) {
      setError(apiError(err, 'Couldn’t update those trips. Please try again.'))
    } finally {
      setApplying(false)
    }
  }

  return { candidates, newDefaults, applying, error, check, apply, dismiss: () => setCandidates([]) }
}

export type TripTargetsUpdate = ReturnType<typeof useTripTargetsUpdate>
