import { IconChevronRight, ICON_SM } from '../icons'
import { TABLE_COLUMN_META, type TableColumn, type TableSort } from './closetTable.helpers'

interface Props {
  column: TableColumn
  sort: TableSort
  onSort: (column: TableColumn) => void
}

export function SortableHeader({ column, sort, onSort }: Props) {
  const { label, cls } = TABLE_COLUMN_META[column]
  const active = sort.column === column
  const ariaSort = active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined

  return (
    <th scope="col" aria-sort={ariaSort} className={`px-3 py-2 font-normal ${cls}`}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className={`inline-flex items-center gap-1 font-mono text-label tracking-[0.08em] uppercase cursor-pointer hover:text-text ${active ? 'text-amber' : 'text-text-mid'}`}
      >
        {label}
        <span className={`transition-transform ${active ? '' : 'invisible'} ${sort.dir === 'asc' ? '-rotate-90' : 'rotate-90'}`}>
          <IconChevronRight size={ICON_SM} />
        </span>
      </button>
    </th>
  )
}
