import { useState } from 'react'
import type { GearItem } from '../../../lib/gear'
import type { Loadout } from '../../../lib/loadouts'
import { useUnitSystem } from '../../../hooks/useUnitSystem'
import { fmtItemWeight } from '../../../lib/units'
import { GEAR_CATEGORIES } from '../../../types'
import { IconGearCategory, IconPlus, IconSearch, ICON_MD } from '../../icons'

interface Props {
  loadout: Loadout
  closet: GearItem[]
  onAdd: (item: GearItem) => void
  onAddGear: () => void
}

/** Closet items not in this loadout yet and not retired, matching the filter, in category order. */
function pickable(closet: GearItem[], loadout: Loadout, filter: string): GearItem[] {
  const inLoadout = new Set(loadout.items.map((e) => e.gearItemId))
  const words = filter.toLowerCase().split(/\s+/).filter(Boolean)
  return closet
    .filter((item) => !item.retired && !inLoadout.has(item._id))
    .filter((item) => words.every((w) => `${item.resolved.name} ${item.resolved.brand ?? ''}`.toLowerCase().includes(w)))
    .sort((a, b) => GEAR_CATEGORIES.indexOf(a.resolved.category) - GEAR_CATEGORIES.indexOf(b.resolved.category))
}

export function ClosetPicker({ loadout, closet, onAdd, onAddGear }: Props) {
  const sys = useUnitSystem()
  const [filter, setFilter] = useState('')
  const items = pickable(closet, loadout, filter)

  return (
    <aside aria-labelledby="closet-picker" className="flex-[1_1_240px] max-w-75 min-w-0 flex flex-col gap-2.5">
      <h2 id="closet-picker" className="font-mono text-label font-medium tracking-[0.14em] uppercase text-text-mid">Add from your closet</h2>
      <label className="flex items-center gap-2 min-h-10 px-2.5 border border-border rounded-md bg-surface text-text-dim">
        <IconSearch />
        <span className="sr-only">Filter your closet</span>
        <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter" className="flex-1 min-w-0 bg-transparent border-none outline-none text-text text-body-sm" />
      </label>
      <ul className="list-none m-0 p-0 flex flex-col gap-1.5 max-h-[60vh] overflow-y-auto">
        {items.map((item) => (
          <li key={item._id} className="flex items-center gap-2.5 px-2.5 py-2 border border-border rounded-md bg-surface">
            <span className="text-text-dim"><IconGearCategory category={item.resolved.category} size={ICON_MD} /></span>
            <span className="flex-1 min-w-0">
              <span className="block text-body-sm">{item.resolved.name}</span>
              <span className="block font-mono text-caption text-text-mid">{fmtItemWeight(item.resolved.weightGrams, sys)}</span>
            </span>
            <button type="button" aria-label={`Add ${item.resolved.name}`} onClick={() => onAdd(item)} className="w-9 h-9 flex items-center justify-center rounded-md border border-amber-border bg-amber-dim text-amber cursor-pointer hover:bg-amber-glow">
              <IconPlus />
            </button>
          </li>
        ))}
        {items.length === 0 && <li className="text-body-sm text-text-mid px-1">{filter ? 'Nothing matches.' : 'Everything in your closet is in this loadout.'}</li>}
      </ul>
      <button type="button" onClick={onAddGear} className="btn-text text-amber hover:text-amber-hover self-start">Not in your closet? Add gear</button>
    </aside>
  )
}
