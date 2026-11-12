import { SLOTS } from './dayMealDialog.helpers'
import { SlotSection } from './SlotSection'
import type { MealItem, MealSlot } from '../../types'

type MealSlotsListProps = {
  slots: Record<MealSlot, MealItem[]>
  onAdd: (slot: MealSlot) => void
  onUpdate: (slot: MealSlot, id: string, patch: Partial<MealItem>) => void
  onRemove: (slot: MealSlot, id: string) => void
}

export function MealSlotsList({ slots, onAdd, onUpdate, onRemove }: MealSlotsListProps) {
  return (
    <div className="overflow-y-auto p-5 flex flex-col gap-5">
      {SLOTS.map(slot => (
        <SlotSection
          key={slot}
          slot={slot}
          items={slots[slot]}
          onAdd={() => onAdd(slot)}
          onUpdate={(id, patch) => onUpdate(slot, id, patch)}
          onRemove={id => onRemove(slot, id)}
        />
      ))}
    </div>
  )
}
