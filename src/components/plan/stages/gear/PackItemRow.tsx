import type { PackedItem } from '../../../../lib/planGear'
import { useUnitSystem } from '../../../../hooks/useUnitSystem'
import { fmtItemWeight } from '../../../../lib/units'
import { GEAR_USES } from '../../../../types'
import { IconGroup, IconMinus, IconPlus, IconX, ICON_SM } from '../../../icons'
import { GEAR_CATEGORY_LABELS, GEAR_USE_LABELS, MAX_LOADOUT_QTY } from '../../../gear/gear.constants'
import { lineGrams } from './gearStage.helpers'
import type { PackEdits } from './usePackEdits'

const STEP_CLS = 'w-7 h-7 flex items-center justify-center border-none bg-transparent text-text-mid hover:text-text cursor-pointer disabled:opacity-40 disabled:cursor-default'

interface Props {
  item: PackedItem
  edits: PackEdits
  /** It's going as group gear instead — shared from this pack. */
  inGroup: boolean
  /** Omitted when it can't be shared: a solo trip, or a viewer. */
  onShare?: () => void
}

function RowTag({ item, inGroup }: { item: PackedItem; inGroup: boolean }) {
  if (item.leftHome && inGroup) return <span className="text-sky"> · In group gear</span>
  if (item.leftHome) return <span className="text-text-dim"> · Left home</span>
  if (item.addedForTrip) return <span className="text-amber"> · Added for this trip</span>
  return null
}

// The name keeps its room; the controls wrap underneath on a narrow screen.
export function PackItemRow({ item, edits, inGroup, onShare }: Props) {
  const sys = useUnitSystem()
  const { gearItemId, name, leftHome } = item

  return (
    <li className={`flex items-center gap-x-3 gap-y-1.5 px-[18px] py-2 border-t border-border min-h-11 flex-wrap ${item.addedForTrip && !leftHome ? 'bg-amber-glow' : ''}`}>
      <span className="flex-[1_1_140px] min-w-0">
        <span className={`block text-body-sm truncate ${leftHome && !inGroup ? 'line-through text-text-dim' : ''} ${inGroup ? 'text-text-mid' : ''}`}>{name}</span>
        <span className="block font-mono text-label tracking-[0.08em] uppercase text-text-dim">{GEAR_CATEGORY_LABELS[item.category]}<RowTag item={item} inGroup={inGroup} /></span>
      </span>
      {!leftHome && (
        <>
          <label className="sr-only" htmlFor={`pack-use-${gearItemId}`}>How {name} travels</label>
          <select
            id={`pack-use-${gearItemId}`}
            value={item.use}
            onChange={(e) => edits.setUse(gearItemId, GEAR_USES.find((u) => u === e.target.value) ?? 'carried')}
            className="min-h-8 pl-2 pr-8 rounded-sm border border-border bg-surface-2 text-text text-fine"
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
      {!leftHome && onShare && (
        <button type="button" aria-label={`Share ${name} with the group`} title="Share with the group" className="btn-icon-action" onClick={onShare}><IconGroup size={ICON_SM} /></button>
      )}
      {/* Something now in the group gear comes back by removing it there, so it's never counted twice. */}
      {leftHome && !inGroup && <button type="button" aria-label={`Pack ${name} again`} className="btn btn-sm btn-ghost" onClick={() => edits.putBack(gearItemId)}>Undo</button>}
      {!leftHome && <button type="button" aria-label={`Remove ${name}`} className="btn-icon-action del" onClick={() => edits.remove(item)}><IconX size={ICON_SM} /></button>}
    </li>
  )
}
