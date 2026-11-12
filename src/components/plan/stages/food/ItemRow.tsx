import { IconX } from '../../../icons'
import { INPUT_CLS } from './dayMealDialog.helpers'
import { ItemMacroFields } from './ItemMacroFields'
import type { MealItem } from '../../types'

type ItemRowProps = {
  item: MealItem
  onUpdate: (patch: Partial<MealItem>) => void
  onRemove: () => void
}

export function ItemRow({ item, onUpdate, onRemove }: ItemRowProps) {
  return (
    <div className="bg-surface-2 border border-border rounded-lg p-2.5 flex flex-col gap-2">
      <div className="flex items-center gap-1.5">
        <input
          className={`flex-1 ${INPUT_CLS} text-body-sm`}
          placeholder="Item name…"
          value={item.name}
          onChange={e => onUpdate({ name: e.target.value })}
        />
        <button type="button" onClick={onRemove} className="shrink-0 text-text-dim hover:text-text transition-colors cursor-pointer" aria-label="Remove item">
          <IconX size={13} />
        </button>
      </div>
      <ItemMacroFields item={item} onUpdate={onUpdate} />
    </div>
  )
}
