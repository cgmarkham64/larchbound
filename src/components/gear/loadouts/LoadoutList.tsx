import type { GearItem } from '../../../lib/gear'
import type { Loadout } from '../../../lib/loadouts'
import { useUnitSystem } from '../../../hooks/useUnitSystem'
import { fmtTotalWeight } from '../../../lib/units'
import { loadoutLines, loadoutTotals } from './loadout.helpers'

interface Props {
  loadouts: Loadout[]
  closetById: Map<string, GearItem>
  selectedId: string
  onSelect: (id: string) => void
  onNew: () => void
  creating: boolean
}

const ITEM_CLS = 'text-left px-3.5 py-3 rounded-md border text-text cursor-pointer transition-colors'

export function LoadoutList({ loadouts, closetById, selectedId, onSelect, onNew, creating }: Props) {
  const sys = useUnitSystem()
  return (
    <nav aria-label="Your loadouts" className="flex-[1_1_200px] max-w-60 min-w-0 flex flex-col gap-2">
      {loadouts.map((loadout) => {
        const totals = loadoutTotals(loadoutLines(loadout, closetById))
        const selected = loadout._id === selectedId
        return (
          <button
            key={loadout._id}
            type="button"
            aria-current={selected}
            onClick={() => onSelect(loadout._id)}
            className={`${ITEM_CLS} ${selected ? 'border-amber bg-surface-2' : 'border-border bg-surface hover:border-border-mid'}`}
          >
            <span className="flex justify-between items-center gap-1.5">
              <span className="font-semibold text-body">{loadout.name}</span>
              {loadout.isDefault && <span aria-label="Default loadout" className="text-amber">★</span>}
            </span>
            <span className="block font-mono text-caption text-text-mid">{totals.items} items · {fmtTotalWeight(totals.base, sys)}</span>
          </button>
        )
      })}
      <button
        type="button"
        onClick={onNew}
        disabled={creating}
        className="min-h-11 border border-dashed border-border-mid rounded-md bg-transparent text-text-mid hover:text-text text-body-sm cursor-pointer"
      >
        {creating ? 'Creating…' : '+ New loadout'}
      </button>
    </nav>
  )
}
