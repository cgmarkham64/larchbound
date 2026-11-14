import type { GearItem } from '../../lib/gear'
import { itemVariantLabel, type ItemComparator } from './closet.helpers'
import { GEAR_STATUSES, tableStatus } from './gearStatus'
import { GEAR_USE_LABELS } from './gear.constants'
import { nextSort, sortComparator, type ColumnMeta, type SortValue, type TableSort as SortOf } from './tableSort'

export const TABLE_COLUMNS = ['name', 'brand', 'size', 'color', 'use', 'status', 'loadouts', 'weight'] as const

export type TableColumn = (typeof TABLE_COLUMNS)[number]
export type TableSort = SortOf<TableColumn>

// Brand, color and loadouts drop out on narrow screens.
const WIDE_ONLY = 'hidden sm:table-cell'

/**
 * Header label and the classes shared by a column's header and cells. The table lays out at fixed widths
 * (Name takes what's left), so columns don't shift as filtering and sorting change which rows show.
 */
export const TABLE_COLUMN_META: Record<TableColumn, ColumnMeta> = {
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

/** Sorts by one column; blanks always go last, whichever way it runs. */
export function tableComparator(sort: TableSort, loadoutCounts: Map<string, number>): ItemComparator {
  return sortComparator(sort, (item: GearItem, column: TableColumn) => sortValue(item, column, loadoutCounts))
}

/** Clicking the sorted column flips it; a new column starts in its natural direction. */
export function nextTableSort(current: TableSort, column: TableColumn): TableSort {
  return nextSort(current, column, NUMERIC_COLUMNS)
}
