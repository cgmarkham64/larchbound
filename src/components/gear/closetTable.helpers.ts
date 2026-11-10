import type { GearItem } from '../../lib/gear'
import { itemVariantLabel, type ItemComparator } from './closet.helpers'
import { GEAR_STATUSES, tableStatus } from './gearStatus'
import { GEAR_USE_LABELS } from './gear.constants'

export const TABLE_COLUMNS = ['name', 'brand', 'size', 'color', 'use', 'status', 'loadouts', 'weight'] as const

export type TableColumn = (typeof TABLE_COLUMNS)[number]
export type SortDir = 'asc' | 'desc'

export interface TableSort {
  column: TableColumn
  dir: SortDir
}

// Brand, color and loadouts drop out on narrow screens.
const WIDE_ONLY = 'hidden sm:table-cell'

/**
 * Header label and the classes shared by a column's header and cells. The table lays out at fixed widths
 * (Name takes what's left), so columns don't shift as filtering and sorting change which rows show.
 */
export const TABLE_COLUMN_META: Record<TableColumn, { label: string; cls: string }> = {
  name: { label: 'Name', cls: '' },
  brand: { label: 'Brand', cls: `${WIDE_ONLY} w-32` },
  size: { label: 'Size', cls: 'w-24' },
  color: { label: 'Color', cls: `${WIDE_ONLY} w-24` },
  use: { label: 'Use', cls: 'w-28' },
  status: { label: 'Status', cls: 'w-48' },
  loadouts: { label: 'Loadouts', cls: `${WIDE_ONLY} w-28 text-right` },
  weight: { label: 'Weight', cls: 'w-24 text-right' },
}

/** Matches the card view's default, heaviest first. */
export const DEFAULT_TABLE_SORT: TableSort = { column: 'weight', dir: 'desc' }

// Numbers read best biggest first; text A→Z.
const NUMERIC_COLUMNS: ReadonlySet<TableColumn> = new Set(['loadouts', 'weight'])

type SortValue = string | number | null

function sortValue(item: GearItem, column: TableColumn, loadoutCounts: Map<string, number>): SortValue {
  switch (column) {
    case 'name': return item.resolved.name
    case 'brand': return item.resolved.brand || null
    case 'size': return itemVariantLabel(item)
    case 'color': return item.color || null
    case 'use': return GEAR_USE_LABELS[item.defaultUse]
    case 'status': {
      const status = tableStatus(item)
      return status && GEAR_STATUSES.indexOf(status)
    }
    case 'loadouts': return loadoutCounts.get(item._id) ?? 0
    case 'weight': return item.resolved.weightGrams
  }
}

function compareValues(a: NonNullable<SortValue>, b: NonNullable<SortValue>): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b), undefined, { sensitivity: 'base', numeric: true })
}

/** Sorts by one column; blanks always go last, whichever way it runs. */
export function tableComparator({ column, dir }: TableSort, loadoutCounts: Map<string, number>): ItemComparator {
  const sign = dir === 'asc' ? 1 : -1
  return (a, b) => {
    const va = sortValue(a, column, loadoutCounts)
    const vb = sortValue(b, column, loadoutCounts)
    if (va == null || vb == null) return (va == null ? 1 : 0) - (vb == null ? 1 : 0)
    return sign * compareValues(va, vb)
  }
}

/** Clicking the sorted column flips it; a new column starts in its natural direction. */
export function nextTableSort(current: TableSort, column: TableColumn): TableSort {
  if (current.column === column) return { column, dir: current.dir === 'asc' ? 'desc' : 'asc' }
  return { column, dir: NUMERIC_COLUMNS.has(column) ? 'desc' : 'asc' }
}
