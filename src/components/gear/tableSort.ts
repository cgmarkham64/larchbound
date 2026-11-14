// Click-to-sort columns, shared by the closet and admin catalog tables.

export type SortDir = 'asc' | 'desc'

export interface TableSort<C extends string> {
  column: C
  dir: SortDir
}

/** Header label and the classes shared by a column's header and cells. */
export interface ColumnMeta {
  label: string
  cls: string
}

export type SortValue = string | number | null

function compareValues(a: NonNullable<SortValue>, b: NonNullable<SortValue>): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b), undefined, { sensitivity: 'base', numeric: true })
}

/** Sorts by one column; blanks always go last, whichever way it runs. */
export function sortComparator<T, C extends string>({ column, dir }: TableSort<C>, valueOf: (row: T, column: C) => SortValue) {
  const sign = dir === 'asc' ? 1 : -1
  return (a: T, b: T): number => {
    const va = valueOf(a, column)
    const vb = valueOf(b, column)
    if (va == null || vb == null) return (va == null ? 1 : 0) - (vb == null ? 1 : 0)
    return sign * compareValues(va, vb)
  }
}

/** Clicking the sorted column flips it; a new column starts in its natural direction — numbers biggest first, text A→Z. */
export function nextSort<C extends string>(current: TableSort<C>, column: C, numericColumns: ReadonlySet<C>): TableSort<C> {
  if (current.column === column) return { column, dir: current.dir === 'asc' ? 'desc' : 'asc' }
  return { column, dir: numericColumns.has(column) ? 'desc' : 'asc' }
}
