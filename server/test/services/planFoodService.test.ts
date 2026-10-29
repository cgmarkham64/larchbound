import { describe, expect, it } from 'vitest'
import { sharedFoodPatch } from '../../src/services/planFoodService'

describe('sharedFoodPatch', () => {
  it('strips every personal key and keeps the shared ones', () => {
    const patch = {
      bearCanNeed: 'required',
      meals: [{ name: 'Oats' }],
      mealsLocked: true,
      resupplyStops: [{ day: 3 }],
      targets: { kcal: 3000 },
      resupplyFields: {},
      resupplyStatus: 'shipped',
    }
    expect(sharedFoodPatch(patch)).toEqual({ bearCanNeed: 'required' })
  })

  it('returns an empty object for a patch with only personal keys', () => {
    expect(sharedFoodPatch({ meals: [] })).toEqual({})
  })

  it.each([[null], [undefined], ['food'], [[{ meals: [] }]]])('passes a non-object %j through untouched', (value) => {
    expect(sharedFoodPatch(value)).toEqual(value)
  })
})
