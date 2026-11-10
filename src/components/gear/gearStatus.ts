import type { GearItem } from '../../lib/gear'
import { fmtItemWeight, type UnitSystem } from '../../lib/units'

// The facts worth flagging about a closet item, most useful first. A card shows the first;
// the table has its own Use and Loadouts columns, so its Status shows only the rest.
export const GEAR_STATUSES = ['retired', 'modified', 'worn', 'consumable', 'homemade', 'unverified', 'in-loadouts'] as const

export type GearStatus = (typeof GEAR_STATUSES)[number]

const TABLE_HIDDEN_STATUSES: ReadonlySet<GearStatus> = new Set(['worn', 'consumable', 'in-loadouts'])

const STATUS_TESTS: Record<GearStatus, (item: GearItem, loadoutCount: number) => boolean> = {
  retired: (item) => item.retired,
  modified: ({ resolved }) => resolved.modified && resolved.weightGrams != null && resolved.catalogWeightGrams != null,
  worn: (item) => item.defaultUse === 'worn',
  consumable: (item) => item.defaultUse === 'consumable',
  homemade: (item) => !item.product,
  unverified: (item) => item.product?.status === 'unverified',
  'in-loadouts': (_item, loadoutCount) => loadoutCount > 0,
}

export const GEAR_STATUS_TONES: Record<GearStatus, string> = {
  retired: 'text-text-dim',
  modified: 'text-amber',
  worn: 'text-sky',
  consumable: 'text-pine',
  homemade: 'text-text-mid',
  unverified: 'text-text-mid',
  'in-loadouts': 'text-text-dim',
}

/** The one most useful fact about an item, for its card. */
export function cardStatus(item: GearItem, loadoutCount: number): GearStatus | null {
  return GEAR_STATUSES.find((status) => STATUS_TESTS[status](item, loadoutCount)) ?? null
}

/** The most useful fact the table's other columns don't already show. */
export function tableStatus(item: GearItem): GearStatus | null {
  return GEAR_STATUSES.find((status) => !TABLE_HIDDEN_STATUSES.has(status) && STATUS_TESTS[status](item, 0)) ?? null
}

function modifiedLabel(item: GearItem, sys: UnitSystem): string {
  const diff = (item.resolved.weightGrams ?? 0) - (item.resolved.catalogWeightGrams ?? 0)
  return `Modified · ${diff < 0 ? '−' : '+'}${fmtItemWeight(Math.abs(diff), sys)}`
}

export function gearStatusLabel(status: GearStatus, item: GearItem, loadoutCount: number, sys: UnitSystem): string {
  switch (status) {
    case 'retired': return 'Retired'
    case 'modified': return modifiedLabel(item, sys)
    case 'worn': return 'Worn'
    case 'consumable': return 'Consumable'
    case 'homemade': return 'Homemade · private'
    case 'unverified': return 'Unverified in catalog'
    case 'in-loadouts': return `In ${loadoutCount} loadout${loadoutCount === 1 ? '' : 's'}`
  }
}
