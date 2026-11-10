import type { GearItem } from '../../lib/gear'
import { useUnitSystem } from '../../hooks/useUnitSystem'
import { fmtItemWeight } from '../../lib/units'
import { itemVariantLabel } from './closet.helpers'
import { TABLE_COLUMN_META as COL } from './closetTable.helpers'
import { gearStatusLabel, GEAR_STATUS_TONES, tableStatus } from './gearStatus'
import { GEAR_USE_LABELS } from './gear.constants'

const CELL_CLS = 'px-3 py-2.5 truncate'
const USE_TONES: Record<GearItem['defaultUse'], string> = { carried: 'text-text-mid', worn: 'text-sky', consumable: 'text-pine' }

interface Props {
  item: GearItem
  loadoutCount: number
  onOpen: (item: GearItem) => void
}

// The whole row opens the item; the name is a button so keyboard users can reach it, and its click bubbles up here.
export function ClosetTableRow({ item, loadoutCount, onOpen }: Props) {
  const sys = useUnitSystem()
  const { resolved } = item
  const status = tableStatus(item)

  return (
    <tr onClick={() => onOpen(item)} className="border-t border-surface-2 cursor-pointer hover:bg-surface-2/60 transition-colors">
      <td className={`${CELL_CLS} ${COL.name.cls}`}>
        <button type="button" title={resolved.name} className="max-w-full truncate text-left font-semibold text-text cursor-pointer hover:text-amber">{resolved.name}</button>
      </td>
      <td title={resolved.brand ?? undefined} className={`${CELL_CLS} ${COL.brand.cls} text-text-mid`}>{resolved.brand}</td>
      <td className={`${CELL_CLS} ${COL.size.cls} text-text-mid`}>{itemVariantLabel(item)}</td>
      <td className={`${CELL_CLS} ${COL.color.cls} text-text-mid`}>{item.color}</td>
      <td className={`${CELL_CLS} ${COL.use.cls} ${USE_TONES[item.defaultUse]}`}>{GEAR_USE_LABELS[item.defaultUse]}</td>
      <td className={`${CELL_CLS} ${COL.status.cls} font-mono text-label tracking-[0.08em] uppercase ${status ? GEAR_STATUS_TONES[status] : ''}`}>
        {status && gearStatusLabel(status, item, loadoutCount, sys)}
      </td>
      <td className={`${CELL_CLS} ${COL.loadouts.cls} font-mono text-fine text-text-mid`}>{loadoutCount || ''}</td>
      <td className={`${CELL_CLS} ${COL.weight.cls} font-mono text-fine ${resolved.modified ? 'text-amber' : 'text-text'}`}>
        {fmtItemWeight(resolved.weightGrams, sys)}
      </td>
    </tr>
  )
}
