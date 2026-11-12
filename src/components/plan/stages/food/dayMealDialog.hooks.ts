import { useEffect, useRef, useState } from 'react'
import type { MealItem, MealSlot, PlanMealEntry } from '../../types'
import { blankItem } from './dayMealDialog.helpers'

type MealRow = PlanMealEntry

function initialSlots(day: MealRow): Record<MealSlot, MealItem[]> {
  return {
    breakfast: [...day.items.breakfast],
    lunch:     [...day.items.lunch],
    dinner:    [...day.items.dinner],
    snacks:    [...day.items.snacks],
  }
}

export function useMealSlotsState(day: MealRow, onSave: (updated: MealRow) => void) {
  const [slots, setSlots] = useState<Record<MealSlot, MealItem[]>>(() => initialSlots(day))
  const onSaveRef = useRef(onSave)
  useEffect(() => { onSaveRef.current = onSave })

  function applyUpdate(updated: Record<MealSlot, MealItem[]>) {
    setSlots(updated)
    onSaveRef.current({ ...day, items: updated })
  }

  return {
    slots,
    addItem: (slot: MealSlot) => applyUpdate({ ...slots, [slot]: [...slots[slot], blankItem()] }),
    updateItem: (slot: MealSlot, id: string, patch: Partial<MealItem>) =>
      applyUpdate({ ...slots, [slot]: slots[slot].map(i => i.id === id ? { ...i, ...patch } : i) }),
    removeItem: (slot: MealSlot, id: string) =>
      applyUpdate({ ...slots, [slot]: slots[slot].filter(i => i.id !== id) }),
  }
}

export function useCopyToDays(onCopyTo: (targetIndices: number[]) => void) {
  const [showCopyPicker, setShowCopyPicker] = useState(false)
  const [copyTargets, setCopyTargets] = useState<Set<number>>(new Set())

  function toggleCopyTarget(i: number) {
    setCopyTargets(prev => {
      const next = new Set(prev)
      if (next.has(i)) { next.delete(i) } else { next.add(i) }
      return next
    })
  }

  function applyCopy() {
    onCopyTo([...copyTargets])
    setShowCopyPicker(false)
    setCopyTargets(new Set())
  }

  return { showCopyPicker, setShowCopyPicker, copyTargets, setCopyTargets, toggleCopyTarget, applyCopy }
}
