// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { blankItem, displayToOz, ozToDisplay, sumDayField } from './dayMealDialog.helpers'

describe('weight units', () => {
  it('shows an unset weight as blank', () => {
    expect(ozToDisplay(0, 'oz')).toBe('')
    expect(ozToDisplay(0, 'g')).toBe('')
  })

  it('shows ounces as entered and grams rounded', () => {
    expect(ozToDisplay(3.5, 'oz')).toBe('3.5')
    expect(ozToDisplay(3.5, 'g')).toBe('99')
  })

  it('stores grams as ounces to two decimals', () => {
    expect(displayToOz('100', 'g')).toBe(3.53)
    expect(displayToOz('3.5', 'oz')).toBe(3.5)
  })

  it('treats unparseable input as zero', () => {
    expect(displayToOz('', 'oz')).toBe(0)
    expect(displayToOz('abc', 'g')).toBe(0)
  })

  it('round-trips a gram entry to within a gram', () => {
    expect(Number(ozToDisplay(displayToOz('250', 'g'), 'g'))).toBeCloseTo(250, -1)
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
