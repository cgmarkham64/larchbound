import { IconX } from '../../../icons'

type DayMealDialogHeaderProps = {
  dayNumber: number
  onClose: () => void
}

export function DayMealDialogHeader({ dayNumber, onClose }: DayMealDialogHeaderProps) {
  return (
    <div className="flex items-center gap-3 px-5 py-4 border-b border-border shrink-0">
      <span className="font-mono text-label font-bold text-amber bg-amber-dim border border-amber-border px-2 py-0.5 rounded">
        D{dayNumber}
      </span>
      <span className="font-heading text-body-sm font-extrabold text-text">Meal plan</span>
      <button type="button" onClick={onClose} className="ml-auto text-text-dim hover:text-text transition-colors cursor-pointer" aria-label="Close">
        <IconX size={16} />
      </button>
    </div>
  )
}
