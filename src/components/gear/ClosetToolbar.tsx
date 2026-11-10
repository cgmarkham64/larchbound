import { IconSearch } from '../icons'
import { ViewToggle } from './ViewToggle'
import { SHOW_FILTERS, SORT_ORDERS, type ClosetViewMode, type ShowFilter, type SortOrder } from './gear.constants'

const SELECT_CLS = 'min-h-10 pl-2.5 pr-8 rounded-md border border-border bg-surface text-text text-body-sm'

interface Props {
  search: string
  onSearch: (value: string) => void
  show: ShowFilter
  onShow: (value: ShowFilter) => void
  sort: SortOrder
  onSort: (value: SortOrder) => void
  view: ClosetViewMode
  onView: (value: ClosetViewMode) => void
}

// The table sorts by its column headers, so the Sort dropdown is only for cards.
export function ClosetToolbar({ search, onSearch, show, onShow, sort, onSort, view, onView }: Props) {
  return (
    <div className="flex flex-wrap gap-2.5 items-center">
      <label className="flex-[1_1_260px] flex items-center gap-2 min-h-10 px-3 border border-border focus-within:border-border-mid rounded-md bg-surface text-text-dim">
        <IconSearch />
        <span className="sr-only">Search your closet</span>
        <input
          type="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Search your closet"
          className="flex-1 min-w-0 bg-transparent border-none outline-none text-text text-body-sm"
        />
      </label>
      <label className="flex items-center gap-2 text-body-sm text-text-mid">
        Show
        <select value={show} onChange={(e) => onShow(SHOW_FILTERS.find((f) => f.id === e.target.value)?.id ?? 'all')} className={SELECT_CLS}>
          {SHOW_FILTERS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
      </label>
      {view === 'cards' && (
        <label className="flex items-center gap-2 text-body-sm text-text-mid">
          Sort
          <select value={sort} onChange={(e) => onSort(SORT_ORDERS.find((o) => o.id === e.target.value)?.id ?? 'heaviest')} className={SELECT_CLS}>
            {SORT_ORDERS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </label>
      )}
      <ViewToggle view={view} onView={onView} />
    </div>
  )
}
