import { GEAR_CATEGORIES } from '../../../types'
import { SearchField } from '../SearchField'
import { GEAR_CATEGORY_LABELS, TOOLBAR_SELECT_CLS } from '../gear.constants'
import { ALL, NEEDS_REVIEW, type CatalogFilter } from './catalogTable.helpers'

const STATUS_OPTIONS = [
  { id: ALL, label: 'Any status' },
  { id: NEEDS_REVIEW, label: 'Needs review' },
  { id: 'unverified', label: 'Unverified' },
  { id: 'verified', label: 'Verified' },
] as const

const LABEL_CLS = 'flex items-center gap-2 text-body-sm text-text-mid'

export function CatalogToolbar({ filter, onChange }: { filter: CatalogFilter; onChange: (filter: CatalogFilter) => void }) {
  return (
    <div className="flex flex-wrap gap-2.5 items-center">
      <SearchField label="Search the catalog" value={filter.query} onChange={(query) => onChange({ ...filter, query })} />
      <label className={LABEL_CLS}>
        Status
        <select
          value={filter.status}
          onChange={(e) => onChange({ ...filter, status: STATUS_OPTIONS.find((o) => o.id === e.target.value)?.id ?? ALL })}
          className={TOOLBAR_SELECT_CLS}
        >
          {STATUS_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </label>
      <label className={LABEL_CLS}>
        Category
        <select
          value={filter.category}
          onChange={(e) => onChange({ ...filter, category: GEAR_CATEGORIES.find((c) => c === e.target.value) ?? ALL })}
          className={TOOLBAR_SELECT_CLS}
        >
          <option value={ALL}>All categories</option>
          {GEAR_CATEGORIES.map((c) => <option key={c} value={c}>{GEAR_CATEGORY_LABELS[c]}</option>)}
        </select>
      </label>
    </div>
  )
}
