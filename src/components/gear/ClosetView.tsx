import { useState } from 'react'
import type { GearItem } from '../../lib/gear'
import { useDebounce } from '../../hooks/useDebounce'
import { MoonLoader } from '../ui/MoonLoader'
import { ClosetToolbar } from './ClosetToolbar'
import { CategoryChips } from './CategoryChips'
import { ClosetCategoryGroup } from './ClosetCategoryGroup'
import { categoryCounts, filterCloset, groupByCategory } from './closet.helpers'
import { ALL_CATEGORIES, type CategoryFilter, type ShowFilter, type SortOrder } from './gear.constants'

const SEARCH_DEBOUNCE_MS = 150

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
  const [category, setCategory] = useState<CategoryFilter>(ALL_CATEGORIES)
  const debouncedSearch = useDebounce(search, SEARCH_DEBOUNCE_MS)

  if (isLoading) return <div className="flex justify-center py-16"><MoonLoader /></div>
  if (isError || !items) return <p role="alert" className="text-body-sm text-red">Couldn't load your gear. Try refreshing.</p>
  if (items.length === 0) return <EmptyCloset onAdd={onAdd} />

  const visible = filterCloset(items, debouncedSearch, show)
  const groups = groupByCategory(visible, category, sort)

  return (
    <div className="flex flex-col gap-5">
      <div className="sticky top-0 z-10 bg-bg pt-1 pb-2.5 flex flex-col gap-3 border-b border-surface-2">
        <ClosetToolbar search={search} onSearch={setSearch} show={show} onShow={setShow} sort={sort} onSort={setSort} />
        <CategoryChips counts={categoryCounts(visible)} total={visible.length} selected={category} onSelect={setCategory} />
      </div>

      {category !== ALL_CATEGORIES && (
        <div className="flex items-center gap-2.5 -mb-1.5 text-body-sm text-text-mid">
          Showing one category
          <button type="button" onClick={() => setCategory(ALL_CATEGORIES)} className="btn-text text-amber hover:text-amber-hover">Show all</button>
        </div>
      )}

      {groups.length === 0
        ? <p className="py-10 text-center text-body-sm text-text-mid">Nothing matches.</p>
        : (
          <div className="flex flex-wrap gap-4 items-start">
            {groups.map((group) => <ClosetCategoryGroup key={group.category} group={group} loadoutCounts={loadoutCounts} onOpen={onOpen} />)}
          </div>
        )}
    </div>
  )
}
