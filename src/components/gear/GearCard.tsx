import type { GearItem } from '../../lib/gear'
import { useUnitSystem } from '../../hooks/useUnitSystem'
import { fmtItemWeight } from '../../lib/units'
import { IconGearCategory } from '../icons'
import { cardStatus, gearStatusLabel, GEAR_STATUS_TONES } from './gearStatus'
import { itemSubtitle } from './closet.helpers'

const CARD_ART_ICON_SIZE = 34
const TAG_CLS = 'block h-[1lh] mt-2 font-mono text-label tracking-[0.08em] uppercase'

// Every line keeps its height, even when empty, so cards in a row match: the name gets two lines, the rest one each.
export function GearCard({ item, loadoutCount, onOpen }: { item: GearItem; loadoutCount: number; onOpen: (item: GearItem) => void }) {
  const sys = useUnitSystem()
  const { resolved } = item
  const status = cardStatus(item, loadoutCount)

  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className="w-50 flex-none text-left p-0 border border-border hover:border-border-mid rounded-xl bg-surface text-text cursor-pointer overflow-hidden transition-colors"
    >
      <span className="flex items-center justify-center h-26 bg-surface-2 border-b border-border text-text-dim">
        <IconGearCategory category={resolved.category} size={CARD_ART_ICON_SIZE} strokeWidth={1.4} />
      </span>
      <span className="block px-3.5 pt-3 pb-3.5">
        <span className="flex justify-between items-start gap-2">
          <span title={resolved.name} className="h-[2lh] font-semibold text-body leading-snug line-clamp-2 break-words">{resolved.name}</span>
          <span className={`font-mono text-fine leading-snug shrink-0 ${resolved.modified ? 'text-amber' : 'text-text'}`}>
            {fmtItemWeight(resolved.weightGrams, sys)}
          </span>
        </span>
        <span className="block h-[1lh] truncate text-fine text-text-mid">{itemSubtitle(item)}</span>
        <span className={`${TAG_CLS} ${status ? GEAR_STATUS_TONES[status] : ''}`}>
          {status && gearStatusLabel(status, item, loadoutCount, sys)}
        </span>
      </span>
    </button>
  )
}
