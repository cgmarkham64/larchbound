// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { changedMacroKeys, effectiveTargets, isOverridden, tripOverrides } from './macroTargets'

const defaults = { calories: '3,500', protein: '120' }

describe('macro targets', () => {
  it('uses the trip value where set and the default everywhere else', () => {
    expect(effectiveTargets({ calories: '4,200', protein: ' ' }, defaults))
      .toEqual({ calories: '4,200', protein: '120', fat: '', carbs: '' })
  })

  it('only counts a set value that differs from the default as the trip’s own', () => {
    expect(isOverridden('calories', { calories: '4,200' }, defaults)).toBe(true)
    expect(isOverridden('calories', { calories: ' 3,500 ' }, defaults)).toBe(false)
    expect(isOverridden('fat', { fat: '' }, defaults)).toBe(false)
  })

  it('drops blanks and copies of a default before saving, so they keep following it', () => {
    expect(tripOverrides({ calories: '3,500', protein: '150', fat: '', carbs: '400' }, defaults))
      .toEqual({ protein: '150', carbs: '400' })
  })

  it('lists the defaults that changed between two saves', () => {
    expect(changedMacroKeys(defaults, { ...defaults, calories: '3,800', fat: '90' })).toEqual(['calories', 'fat'])
  })
})
