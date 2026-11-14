import { IconChevronRight, ICON_SM } from '../icons'
import type { ColumnMeta, TableSort } from './tableSort'

interface Props<C extends string> {
  column: C
  meta: ColumnMeta
  sort: TableSort<C>
  onSort: (column: C) => void
}

export function SortableHeader<C extends string>({ column, meta, sort, onSort }: Props<C>) {
  const active = sort.column === column
  const ariaSort = active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined

  return (
    <th scope="col" aria-sort={ariaSort} className={`px-3 py-2 font-normal ${meta.cls}`}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className={`inline-flex items-center gap-1 font-mono text-label tracking-[0.08em] uppercase cursor-pointer hover:text-text ${active ? 'text-amber' : 'text-text-mid'}`}
      >
        {meta.label}
        <span className={`transition-transform ${active ? '' : 'invisible'} ${sort.dir === 'asc' ? '-rotate-90' : 'rotate-90'}`}>
          <IconChevronRight size={ICON_SM} />
        </span>
      </button>
    </th>
  )
}
