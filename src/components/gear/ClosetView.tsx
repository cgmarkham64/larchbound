import { useState } from 'react'
import type { GearItem } from '../../lib/gear'
import { useDebounce } from '../../hooks/useDebounce'
import { useStoredState } from '../../hooks/useStoredState'
import { MoonLoader } from '../ui/MoonLoader'
import { ClosetToolbar } from './ClosetToolbar'
import { CategoryChips } from './CategoryChips'
import { ClosetCategoryGroup } from './ClosetCategoryGroup'
import { ClosetTable } from './ClosetTable'
import { CARD_SORTERS, categoryCounts, filterCloset, groupByCategory } from './closet.helpers'
import { DEFAULT_TABLE_SORT, nextTableSort, tableComparator, type TableSort } from './closetTable.helpers'
import {
  ALL_CATEGORIES, CLOSET_VIEWS, CLOSET_VIEW_STORAGE_KEY,
  type CategoryFilter, type ClosetViewMode, type ShowFilter, type SortOrder,
} from './gear.constants'

const SEARCH_DEBOUNCE_MS = 150

const parseView = (raw: string): ClosetViewMode | null => CLOSET_VIEWS.find((v) => v.id === raw)?.id ?? null

interface Props {
  items: GearItem[] | undefined
  isLoading: boolean
  isError: boolean
  /** How many loadouts each item is in. */
  loadoutCounts: Map<string, number>
  onOpen: (item: GearItem) => void
  onAdd: () => void
}

function EmptyCloset({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="px-6 py-12 text-center border border-dashed border-border rounded-xl">
      <p className="font-heading text-sub font-bold mb-1">Your closet is empty</p>
      <p className="text-body-sm text-text-mid mb-4">Add the gear you own. You'll build loadouts from it for each trip.</p>
      <button type="button" className="btn btn-primary" onClick={onAdd}>Add gear</button>
    </div>
  )
}

export function ClosetView({ items, isLoading, isError, loadoutCounts, onOpen, onAdd }: Props) {
  const [search, setSearch] = useState('')
  const [show, setShow] = useState<ShowFilter>('all')
  const [sort, setSort] = useState<SortOrder>('heaviest')
  const [tableSort, setTableSort] = useState<TableSort>(DEFAULT_TABLE_SORT)
  const [category, setCategory] = useState<CategoryFilter>(ALL_CATEGORIES)
  const [view, setView] = useStoredState<ClosetViewMode>(CLOSET_VIEW_STORAGE_KEY, 'cards', parseView)
  const debouncedSearch = useDebounce(search, SEARCH_DEBOUNCE_MS)

  if (isLoading) return <div className="flex justify-center py-16"><MoonLoader /></div>
  if (isError || !items) return <p role="alert" className="text-body-sm text-red">Couldn't load your gear. Try refreshing.</p>
  if (items.length === 0) return <EmptyCloset onAdd={onAdd} />

  const visible = filterCloset(items, debouncedSearch, show)
  const compare = view === 'table' ? tableComparator(tableSort, loadoutCounts) : CARD_SORTERS[sort]
  const groups = groupByCategory(visible, category, compare)

  return (
    <div className="flex flex-col gap-5">
      <div className="sticky top-0 z-10 bg-bg pt-1 pb-2.5 flex flex-col gap-3 border-b border-surface-2">
        <ClosetToolbar search={search} onSearch={setSearch} show={show} onShow={setShow} sort={sort} onSort={setSort} view={view} onView={setView} />
        <CategoryChips counts={categoryCounts(visible)} total={visible.length} selected={category} onSelect={setCategory} />
      </div>

      {category !== ALL_CATEGORIES && (
        <div className="flex items-center gap-2.5 -mb-1.5 text-body-sm text-text-mid">
          Showing one category
          <button type="button" onClick={() => setCategory(ALL_CATEGORIES)} className="btn-text text-amber hover:text-amber-hover">Show all</button>
        </div>
      )}

      {groups.length === 0 && <p className="py-10 text-center text-body-sm text-text-mid">Nothing matches.</p>}
      {groups.length > 0 && view === 'table' && (
        <ClosetTable groups={groups} sort={tableSort} onSort={(column) => setTableSort(nextTableSort(tableSort, column))} loadoutCounts={loadoutCounts} onOpen={onOpen} />
      )}
      {groups.length > 0 && view === 'cards' && (
        <div className="flex flex-wrap gap-4 items-start">
          {groups.map((group) => <ClosetCategoryGroup key={group.category} group={group} loadoutCounts={loadoutCounts} onOpen={onOpen} />)}
        </div>
      )}
    </div>
  )
}
