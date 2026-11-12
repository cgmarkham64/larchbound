import type { PlanMealEntry } from '../../types'
import { Modal } from '../../../ui/Modal'
import { SLOTS, sumDayField } from './dayMealDialog.helpers'
import { useMealSlotsState, useCopyToDays } from './dayMealDialog.hooks'
import { DayMealDialogHeader } from './DayMealDialogHeader'
import { MealSlotsList } from './MealSlotsList'
import { CopyToDaysPicker } from './CopyToDaysPicker'
import { DayTotalsBar } from './DayTotalsBar'

type MealRow = PlanMealEntry

type DayMealDialogProps = {
  day: MealRow
  dayIndex: number
  totalDays: number
  /** Indices of the days that already have food — copying onto them replaces it. */
  plannedDays: number[]
  onSave: (updated: MealRow) => void
  onCopyTo: (targetIndices: number[]) => void
  onClose: () => void
}

export function DayMealDialog({ day, dayIndex, totalDays, plannedDays, onSave, onCopyTo, onClose }: DayMealDialogProps) {
  const { slots, addItem, updateItem, removeItem } = useMealSlotsState(day, onSave)
  const copy = useCopyToDays(onCopyTo)

  const allItems = SLOTS.flatMap(s => slots[s])
  const canCopy = allItems.length > 0

  return (
    <Modal label={`Day ${day.n} meal plan`} onClose={onClose} panelClassName="bg-surface border border-border rounded-lg w-full max-w-[680px] mx-4 flex flex-col max-h-[82vh]">
      <DayMealDialogHeader dayNumber={day.n} onClose={onClose} />

      <MealSlotsList slots={slots} onAdd={addItem} onUpdate={updateItem} onRemove={removeItem} />

      {copy.showCopyPicker && canCopy && (
        <CopyToDaysPicker
          totalDays={totalDays}
          dayIndex={dayIndex}
          plannedDays={plannedDays}
          copyTargets={copy.copyTargets}
          setCopyTargets={copy.setCopyTargets}
          onToggleTarget={copy.toggleCopyTarget}
          onApply={copy.applyCopy}
          onCancel={() => { copy.setShowCopyPicker(false); copy.setCopyTargets(new Set()) }}
        />
      )}

      <DayTotalsBar
        dayKcal={sumDayField(allItems, 'kcal')}
        dayProtein={sumDayField(allItems, 'proteinG')}
        dayFat={sumDayField(allItems, 'fatG')}
        dayCarbs={sumDayField(allItems, 'carbsG')}
        dayWeightOz={sumDayField(allItems, 'weightOz')}
        totalDays={totalDays}
        canCopy={canCopy}
        showCopyPicker={copy.showCopyPicker && canCopy}
        onToggleCopyPicker={() => copy.setShowCopyPicker(v => !v)}
        onClose={onClose}
      />
    </Modal>
  )
}
