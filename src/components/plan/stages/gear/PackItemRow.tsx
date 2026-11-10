import type { PackedItem } from '../../../../lib/planGear'
import { useUnitSystem } from '../../../../hooks/useUnitSystem'
import { fmtItemWeight } from '../../../../lib/units'
import { GEAR_USES } from '../../../../types'
import { IconMinus, IconPlus, IconX, ICON_SM } from '../../../icons'
import { GEAR_CATEGORY_LABELS, GEAR_USE_LABELS, MAX_LOADOUT_QTY } from '../../../gear/gear.constants'
import { lineGrams } from './gearStage.helpers'
import type { PackEdits } from './usePackEdits'

const STEP_CLS = 'w-7 h-7 flex items-center justify-center border-none bg-transparent text-text-mid hover:text-text cursor-pointer disabled:opacity-40 disabled:cursor-default'

function RowTag({ item }: { item: PackedItem }) {
  if (item.leftHome) return <span className="text-text-dim"> · Left home</span>
  if (item.addedForTrip) return <span className="text-amber"> · Added for this trip</span>
  return null
}

// The name keeps its room; the controls wrap underneath on a narrow screen.
export function PackItemRow({ item, edits }: { item: PackedItem; edits: PackEdits }) {
  const sys = useUnitSystem()
  const { gearItemId, name, leftHome } = item

  return (
    <li className={`flex items-center gap-x-3 gap-y-1.5 px-[18px] py-2 border-t border-border min-h-11 flex-wrap ${item.addedForTrip && !leftHome ? 'bg-amber-glow' : ''}`}>
      <span className="flex-[1_1_140px] min-w-0">
        <span className={`block text-body-sm truncate ${leftHome ? 'line-through text-text-dim' : ''}`}>{name}</span>
        <span className="block font-mono text-label tracking-[0.08em] uppercase text-text-dim">{GEAR_CATEGORY_LABELS[item.category]}<RowTag item={item} /></span>
      </span>
      {!leftHome && (
        <>
          <label className="sr-only" htmlFor={`pack-use-${gearItemId}`}>How {name} travels</label>
          <select
            id={`pack-use-${gearItemId}`}
            value={item.use}
            onChange={(e) => edits.setUse(gearItemId, GEAR_USES.find((u) => u === e.target.value) ?? 'carried')}
            className="min-h-8 px-2 rounded-sm border border-border bg-surface-2 text-text text-fine"
          >
            {GEAR_USES.map((use) => <option key={use} value={use}>{GEAR_USE_LABELS[use]}</option>)}
          </select>
          <span className="inline-flex items-center border border-border rounded-sm">
            <button type="button" aria-label={`Fewer ${name}`} className={STEP_CLS} disabled={item.qty <= 1} onClick={() => edits.changeQty(gearItemId, -1)}><IconMinus size={ICON_SM} /></button>
            <span className="min-w-6 text-center font-mono text-fine">{item.qty}</span>
            <button type="button" aria-label={`More ${name}`} className={STEP_CLS} disabled={item.qty >= MAX_LOADOUT_QTY} onClick={() => edits.changeQty(gearItemId, 1)}><IconPlus size={ICON_SM} /></button>
          </span>
        </>
      )}
      <span className={`flex-[0_0_64px] text-right font-mono text-fine ${leftHome ? 'text-text-dim' : ''}`}>{fmtItemWeight(lineGrams(item), sys)}</span>
      {leftHome
        ? <button type="button" aria-label={`Pack ${name} again`} className="btn btn-sm btn-ghost" onClick={() => edits.putBack(gearItemId)}>Undo</button>
        : <button type="button" aria-label={`Remove ${name}`} className="btn-icon-action del" onClick={() => edits.remove(item)}><IconX size={ICON_SM} /></button>}
    </li>
  )
}
