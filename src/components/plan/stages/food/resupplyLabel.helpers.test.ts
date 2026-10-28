// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { aggregateItemsByName } from './resupplyLabel.helpers'
import { rowKcalAndOz } from './foodStage.helpers'
import type { MealItem } from '../../types'

function item(name: string, weightOz: number, qty?: number): MealItem {
  return { id: `${name}-${weightOz}`, name, kcal: 0, proteinG: 0, fatG: 0, carbsG: 0, weightOz, qty }
}

describe('aggregateItemsByName', () => {
  it('lists each distinct item once, in first-seen order', () => {
    const lines = aggregateItemsByName([item('Oatmeal', 3), item('Ramen', 4), item('Oatmeal', 3)])
    expect(lines.map((l) => l.name)).toEqual(['Oatmeal', 'Ramen'])
  })

  it('adds up quantities of the same item across days', () => {
    const [oatmeal] = aggregateItemsByName([item('Oatmeal', 3), item('Oatmeal', 3, 2)])
    expect(oatmeal.qty).toBe(3)
  })

  // Regression: a line's weight was per unit when qty came from one entry but
  // combined when the same item repeated, so lines didn't add up to the total.
  it('gives each line its total weight, so the lines add up to the label total', () => {
    const items = [item('Oatmeal', 3, 2), item('Ramen', 4), item('Oatmeal', 3)]
    const lines = aggregateItemsByName(items)
    expect(lines).toEqual([{ name: 'Oatmeal', qty: 3, weightOz: 9 }, { name: 'Ramen', qty: 1, weightOz: 4 }])
    expect(lines.reduce((sum, l) => sum + l.weightOz, 0)).toBe(rowKcalAndOz(items).oz)
  })

  it('returns nothing for an empty box', () => {
    expect(aggregateItemsByName([])).toEqual([])
  })
})
