import { fmtGrams, macroSummary } from './dayMealDialog.helpers'

type DayTotalsBarProps = {
  dayKcal: number
  dayProtein: number
  dayFat: number
  dayCarbs: number
  dayWeightOz: number
  totalDays: number
  /** False for a day with no food — copying it would wipe the days it lands on. */
  canCopy: boolean
  showCopyPicker: boolean
  onToggleCopyPicker: () => void
  onClose: () => void
}

export function DayTotalsBar({
  dayKcal, dayProtein, dayFat, dayCarbs, dayWeightOz, totalDays, canCopy, showCopyPicker, onToggleCopyPicker, onClose,
}: DayTotalsBarProps) {
  const hasMacros = dayProtein > 0 || dayFat > 0 || dayCarbs > 0
  const dayWeightDisplay = dayWeightOz > 0 ? fmtGrams(dayWeightOz) : null

  return (
    <div className="border-t border-border px-5 py-3 flex items-center gap-4 shrink-0 flex-wrap">
      <span className="font-mono text-label tracking-[0.12em] uppercase text-text-dim">Day totals</span>
      <span className="font-heading text-body-sm font-extrabold text-amber">
        {dayKcal > 0 ? dayKcal.toLocaleString() : '—'} kcal
      </span>
      {hasMacros && (
        <span className="font-mono text-fine text-text-mid">
          {macroSummary({ fatG: dayFat, carbsG: dayCarbs, proteinG: dayProtein })}
        </span>
      )}
      {dayWeightDisplay && <span className="font-mono text-fine text-text-mid">{dayWeightDisplay}</span>}
      {totalDays > 1 && (
        <button
          type="button"
          onClick={onToggleCopyPicker}
          disabled={!canCopy}
          title={canCopy ? undefined : 'Add food to this day first'}
          className={`font-heading text-caption font-bold tracking-[0.08em] uppercase px-2.5 py-1.5 rounded border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            showCopyPicker
              ? 'border-pine-border bg-pine-dim text-pine'
              : 'border-border text-text-dim hover:border-border-mid hover:text-text-mid'
          }`}
        >
          Copy to days…
        </button>
      )}
      <button type="button" onClick={onClose} className="ml-auto btn btn-ghost">
        Done
      </button>
    </div>
  )
}
