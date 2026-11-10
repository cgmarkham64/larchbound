import type { GearItem } from '../../lib/gear'
import { useUnitSystem } from '../../hooks/useUnitSystem'
import { fmtItemWeight } from '../../lib/units'
import { IconGearCategory, ICON_MD } from '../icons'
import { GearCard } from './GearCard'
import { GEAR_CATEGORY_LABELS } from './gear.constants'
import type { CategoryGroup } from './closet.helpers'

// Sized to its cards, so small categories sit side by side and wrap row by row.
export function ClosetCategoryGroup({ group, onOpen }: { group: CategoryGroup; onOpen: (item: GearItem) => void }) {
  const sys = useUnitSystem()
  const label = GEAR_CATEGORY_LABELS[group.category]

  return (
    <section aria-label={label} className="flex-[0_1_auto] max-w-full flex flex-col gap-2.5 p-3 border border-surface-2 rounded-xl bg-surface/50">
      <div className="flex items-center gap-2 px-0.5">
        <span className="text-amber"><IconGearCategory category={group.category} size={ICON_MD} /></span>
        <h2 className="font-heading text-body font-bold">{label}</h2>
        <span className="ml-auto pl-3 font-mono text-label text-text-mid">
          {group.items.length} · {fmtItemWeight(group.totalGrams, sys)}
        </span>
      </div>
      <div className="flex flex-wrap gap-3">
        {group.items.map((item) => <GearCard key={item._id} item={item} onOpen={onOpen} />)}
      </div>
    </section>
  )
}
