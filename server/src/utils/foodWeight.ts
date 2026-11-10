import { isPlainObject } from './isPlainObject'
import { GRAMS_PER_OUNCE } from './units'

function nonNegative(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

function itemOunces(item: unknown): number {
  if (!isPlainObject(item)) return 0
  // Missing or null means one, as the Food stage counts it.
  const qty = item.qty === undefined || item.qty === null ? 1 : nonNegative(item.qty)
  return nonNegative(item.weightOz) * qty
}

/** A meal row is `{ items: { breakfast: MealItem[], … } }`, or a legacy row with one `weightOz`. */
function rowOunces(row: unknown): number {
  if (!isPlainObject(row)) return 0
  if (!isPlainObject(row.items)) return nonNegative(row.weightOz)
  return Object.values(row.items)
    .flatMap((slot) => (Array.isArray(slot) ? slot : []))
    .reduce((sum: number, item) => sum + itemOunces(item), 0)
}

/**
 * Total weight of every meal in one person's Food stage (PlanFood.data), in
 * grams. Food data is stored loosely, so anything malformed counts as zero.
 */
export function foodWeightGrams(food: unknown): number {
  if (!isPlainObject(food) || !Array.isArray(food.meals)) return 0
  const ounces = food.meals.reduce((sum: number, row) => sum + rowOunces(row), 0)
  return Math.round(ounces * GRAMS_PER_OUNCE)
}
