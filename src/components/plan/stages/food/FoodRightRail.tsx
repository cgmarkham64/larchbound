import { ProgressBar } from '../../ProgressBar'
import { CheckItem } from '../../CheckItem'
import { MEALS_LOCKED_ITEM } from './foodChecklist.helpers'
import type { FoodChecklist } from './foodStage.hooks'

type FoodRightRailProps = {
  checklist: FoodChecklist
  onToggleMealsLocked: () => void
  totals: { value: string; label: string }[]
  headsUp: string | null
}

export function FoodRightRail({ checklist, onToggleMealsLocked, totals, headsUp }: FoodRightRailProps) {
  return (
    <aside className="flex flex-col gap-3.5">
      <div className="bg-surface border border-border rounded-lg p-3.5">
        <div className="font-mono text-label tracking-[0.16em] uppercase text-text-dim mb-2.5">This stage</div>
        {checklist.items.map(c => (
          <CheckItem
            key={c.text} text={c.text} done={c.done}
            onToggle={c.text === MEALS_LOCKED_ITEM ? onToggleMealsLocked : undefined}
          />
        ))}
        <div className="h-px bg-border my-3" />
        <ProgressBar value={checklist.progress} tone="amber" />
        <div className="font-mono text-label text-text-dim text-center mt-1.5">{checklist.doneCount} of {checklist.totalCount}</div>
      </div>

      <div className="bg-surface border border-border rounded-lg p-3.5">
        <div className="font-mono text-label tracking-[0.16em] uppercase text-text-dim mb-2.5">Totals</div>
        <div className="grid grid-cols-2 gap-3">
          {totals.map(t => (
            <div key={t.label}>
              <div className="font-heading text-sub font-extrabold text-amber leading-none">{t.value}</div>
              <div className="font-mono text-label tracking-[0.16em] uppercase text-text-dim mt-1">{t.label}</div>
            </div>
          ))}
        </div>
      </div>

      {headsUp && (
        <div className="px-3 py-3 bg-amber-dim border border-amber-border rounded-lg text-fine text-text-mid leading-relaxed">
          <span className="font-semibold text-amber">Heads up.</span>{' '}
          {headsUp}
        </div>
      )}
    </aside>
  )
}
