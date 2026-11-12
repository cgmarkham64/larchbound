// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { tripTargetsCandidates } from './useTripTargetsUpdate'

describe('tripTargetsCandidates', () => {
  const before = { calories: '3000', protein: '120' }
  const after = { calories: '3500', protein: '120' }

  it('offers trips whose own value differs from a default that changed', () => {
    const trips = [
      { tripId: 'a', title: 'Frozen at the old default', targets: { calories: '3000' } },
      { tripId: 'b', title: 'Already the new default', targets: { calories: '3500' } },
      { tripId: 'c', title: 'Only an unchanged target', targets: { protein: '150' } },
    ]
    expect(tripTargetsCandidates(trips, before, after)).toEqual([{ ...trips[0], fields: ['calories'] }])
  })

  it('offers nothing when no default changed', () => {
    expect(tripTargetsCandidates([{ tripId: 'a', title: 'A', targets: { calories: '4200' } }], before, before)).toEqual([])
  })
})
