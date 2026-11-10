import type { GearItem } from '../../lib/gear'
import { useUnitSystem } from '../../hooks/useUnitSystem'
import { fmtItemWeight, type UnitSystem } from '../../lib/units'
import { IconGearCategory } from '../icons'

const CARD_ART_ICON_SIZE = 34
const TAG_CLS = 'block mt-2 font-mono text-label tracking-[0.08em] uppercase'

/** The one most useful fact about an item, or nothing. */
function cardTag(item: GearItem, loadoutCount: number, sys: UnitSystem): { text: string; tone: string } | null {
  const { resolved, product } = item
  if (item.retired) return { text: 'Retired', tone: 'text-text-dim' }
  if (resolved.modified && resolved.weightGrams != null && resolved.catalogWeightGrams != null) {
    const diff = resolved.weightGrams - resolved.catalogWeightGrams
    return { text: `Modified · ${diff < 0 ? '−' : '+'}${fmtItemWeight(Math.abs(diff), sys)}`, tone: 'text-amber' }
  }
  if (item.defaultUse === 'worn') return { text: 'Worn', tone: 'text-sky' }
  if (item.defaultUse === 'consumable') return { text: 'Consumable', tone: 'text-pine' }
  if (!product) return { text: 'Homemade · private', tone: 'text-text-mid' }
  if (product.status === 'unverified') return { text: 'Unverified in catalog', tone: 'text-text-mid' }
  if (loadoutCount > 0) return { text: `In ${loadoutCount} loadout${loadoutCount === 1 ? '' : 's'}`, tone: 'text-text-dim' }
  return null
}

export function GearCard({ item, loadoutCount, onOpen }: { item: GearItem; loadoutCount: number; onOpen: (item: GearItem) => void }) {
  const sys = useUnitSystem()
  const { resolved } = item
  const tag = cardTag(item, loadoutCount, sys)
  const variant = item.product?.variants.find((v) => v._id === item.variantId)
  const sub = [resolved.brand, variant?.label, item.color].filter(Boolean).join(' · ')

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
        <span className="flex justify-between items-baseline gap-2">
          <span className="font-semibold text-body leading-snug">{resolved.name}</span>
          <span className={`font-mono text-fine shrink-0 ${resolved.modified ? 'text-amber' : 'text-text'}`}>
            {fmtItemWeight(resolved.weightGrams, sys)}
          </span>
        </span>
        {sub && <span className="block text-fine text-text-mid">{sub}</span>}
        {tag && <span className={`${TAG_CLS} ${tag.tone}`}>{tag.text}</span>}
      </span>
    </button>
  )
}
