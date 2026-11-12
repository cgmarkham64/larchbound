// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { blankItem, gramsTextToOz, ozToGramsText, sumDayField } from './dayMealDialog.helpers'

describe('gram weights', () => {
  it('shows an unset weight as blank', () => {
    expect(ozToGramsText(0)).toBe('')
  })

  it('shows stored ounces as whole grams', () => {
    expect(ozToGramsText(3.5)).toBe('99')
  })

  it('treats unparseable input as zero', () => {
    expect(gramsTextToOz('')).toBe(0)
    expect(gramsTextToOz('abc')).toBe(0)
  })

  it('round-trips a gram entry back to the same whole gram', () => {
    expect(ozToGramsText(gramsTextToOz('250'))).toBe('250')
  })
})

describe('sumDayField', () => {
  it('multiplies by qty, defaulting to one', () => {
    const items = [{ ...blankItem(), kcal: 300, qty: 2 }, { ...blankItem(), kcal: 150 }]
    expect(sumDayField(items, 'kcal')).toBe(750)
  })
})

describe('blankItem', () => {
  it('starts empty with a unique id', () => {
    const [a, b] = [blankItem(), blankItem()]
    expect(a).toMatchObject({ name: '', kcal: 0, weightOz: 0 })
    expect(a.id).not.toBe(b.id)
  })
})
