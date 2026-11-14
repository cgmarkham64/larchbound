import { SearchField } from './SearchField'
import { ViewToggle } from './ViewToggle'
import { SHOW_FILTERS, SORT_ORDERS, TOOLBAR_SELECT_CLS as SELECT_CLS, type ClosetViewMode, type ShowFilter, type SortOrder } from './gear.constants'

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
      <SearchField label="Search your closet" value={search} onChange={onSearch} />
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
