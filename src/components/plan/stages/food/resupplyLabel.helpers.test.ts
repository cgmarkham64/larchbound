// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { aggregateItemsByName } from './resupplyLabel.helpers'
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

  it('returns nothing for an empty box', () => {
    expect(aggregateItemsByName([])).toEqual([])
  })
})
