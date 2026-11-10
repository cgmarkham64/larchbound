import { useUnitSystem } from '../../../hooks/useUnitSystem'
import { fmtItemWeight, fmtTotalWeight } from '../../../lib/units'
import { baseWeightByGroup, loadoutTotals, type LoadoutLine } from './loadout.helpers'

const TILE_LABEL_CLS = 'font-mono text-label tracking-[0.14em] uppercase text-text-mid'

// Base / worn / consumable, and what the base weight is made of.
export function LoadoutTotals({ lines }: { lines: LoadoutLine[] }) {
  const sys = useUnitSystem()
  const totals = loadoutTotals(lines)
  const groups = baseWeightByGroup(lines)
  const tiles = [
    { label: 'Base', grams: totals.base, accent: true },
    { label: 'Worn', grams: totals.worn, accent: false },
    { label: 'Consumable', grams: totals.consumable, accent: false },
  ]

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2.5">
        {tiles.map((tile) => (
          <div key={tile.label} className="px-3 py-2.5 rounded-md bg-surface-2">
            <div className={TILE_LABEL_CLS}>{tile.label}</div>
            <div className={`font-mono text-h3 ${tile.accent ? 'text-amber' : 'text-text'}`}>{fmtTotalWeight(tile.grams, sys)}</div>
          </div>
        ))}
      </div>
      {groups.length > 0 && (
        <div>
          <div role="img" aria-label="Base weight by category" className="flex h-2.5 rounded-sm overflow-hidden gap-0.5">
            {/* Segment widths are the data — the one inline style here. */}
            {groups.map(({ group, grams }) => <span key={group.id} className={group.swatch} style={{ flexGrow: grams }} />)}
          </div>
          <div className="flex flex-wrap gap-x-3.5 gap-y-1.5 mt-2">
            {groups.map(({ group, grams }) => (
              <span key={group.id} className="inline-flex items-center gap-1.5 text-fine text-text-mid">
                <span aria-hidden="true" className={`w-2 h-2 rounded-xs ${group.swatch}`} />
                {group.label} <span className="font-mono">{fmtItemWeight(grams, sys)}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
