import type { GearProduct } from '../../../lib/gear'
import type { ProductChanges } from '../../../lib/gearReview'
import type { UnitSystem } from '../../../lib/units'
import { describeChanges, type ChangeLine } from './suggestion.helpers'

export type ChangeKey = keyof ProductChanges

// The order the dialog lists them in, matching the edit form.
const CHANGE_KEYS: ChangeKey[] = ['brand', 'name', 'category', 'weightGrams', 'variants', 'volumeL', 'sidedness', 'link']

/** One field an AI check would change: its from → to lines, and whether it only fills in a blank. */
export interface ChangeGroup {
  key: ChangeKey
  lines: ChangeLine[]
  fillsIn: boolean
}

export function changeGroups(product: GearProduct, changes: ProductChanges, sys: UnitSystem): ChangeGroup[] {
  return CHANGE_KEYS.flatMap((key) => {
    if (changes[key] === undefined) return []
    const lines = describeChanges(product, { [key]: changes[key] }, sys)
    return lines.length ? [{ key, lines, fillsIn: lines.every((l) => l.added) }] : []
  })
}

/** The changes for the ticked fields only. */
export function pickChanges(changes: ProductChanges, keep: ReadonlySet<ChangeKey>): ProductChanges {
  return CHANGE_KEYS.reduce<ProductChanges>(
    (picked, key) => (keep.has(key) && changes[key] !== undefined ? { ...picked, [key]: changes[key] } : picked),
    {},
  )
}

/** A source link's label: its title, then where it lives — several pages on one site often share a title. */
export function sourceLabel({ url, title }: { url: string; title: string }): string {
  try {
    const { hostname, pathname } = new URL(url)
    const place = `${hostname.replace(/^www\./, '')}${pathname === '/' ? '' : pathname}`
    return title && title !== place ? `${title} — ${place}` : place
  } catch {
    return title || url
  }
}
