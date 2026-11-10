import type { GearCategory } from '../../types'
import { IconGearCategory, ICON_MD } from '../icons'
import { ALL_CATEGORIES, GEAR_CATEGORY_LABELS, type CategoryFilter } from './gear.constants'

const CHIP_CLS = 'inline-flex items-center gap-1.5 flex-none min-h-9 px-3 rounded-full border text-fine whitespace-nowrap cursor-pointer transition-colors'
const CHIP_ON = 'border-amber bg-amber-dim text-amber'
const CHIP_OFF = 'border-border bg-surface text-text-mid hover:border-border-mid hover:text-text'

interface Props {
  counts: Array<{ category: GearCategory; count: number }>
  total: number
  selected: CategoryFilter
  onSelect: (category: CategoryFilter) => void
}

// One scrolling row — many categories would push the grid down if they wrapped.
export function CategoryChips({ counts, total, selected, onSelect }: Props) {
  const chip = (id: CategoryFilter, label: string, count: number, category?: GearCategory) => (
    <button
      key={id}
      type="button"
      aria-pressed={selected === id}
      onClick={() => onSelect(id)}
      className={`${CHIP_CLS} ${selected === id ? CHIP_ON : CHIP_OFF}`}
    >
      {category && <IconGearCategory category={category} size={ICON_MD} />}
      {label}
      <span className="font-mono text-caption opacity-80">{count}</span>
    </button>
  )

  return (
    <div role="group" aria-label="Filter by category" className="flex gap-1.5 overflow-x-auto pb-0.5">
      {chip(ALL_CATEGORIES, 'All', total)}
      {counts.map(({ category, count }) => chip(category, GEAR_CATEGORY_LABELS[category], count, category))}
    </div>
  )
}
