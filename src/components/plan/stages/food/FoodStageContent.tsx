import type { StageBodyProps } from '../../types'
import { TargetsCard } from './TargetsCard'
import { MealGrid } from './MealGrid'
import { ResupplySection } from './ResupplySection'
import { BearCanNeedCard } from './BearCanNeedCard'
import { FoodRightRail } from './FoodRightRail'
import { FoodDayDialog } from './FoodDayDialog'
import {
  useFoodState, useFoodPersist, useRemoveResupplyWaypoint, useFoodChecklist,
  useFoodSuggestions, useFoodTotals, computeHeadsUp,
} from './foodStage.hooks'
import { daysOnTarget } from './foodStage.helpers'

export function FoodStageContent({ plan, onChange, onProgress, trip, onJump, canEdit = true, myFood, onMyFoodChange }: StageBodyProps) {
  const s = useFoodState(myFood, plan, trip)
  useFoodPersist(onChange, onMyFoodChange, {
    meals: s.meals, mealsLocked: s.mealsLocked, resupplyStops: s.resupplyStops, targets: s.toSave,
  }, s.bearCanNeed)
  const handleRemoveWaypoint = useRemoveResupplyWaypoint(trip)

  const resupplyWaypoints = (trip?.waypoints ?? []).filter(w => w.type === 'resupply')
  const checklist = useFoodChecklist({
    targets: s.targets, resupplyWaypointIds: resupplyWaypoints.map(w => w.id),
    resupplyStops: s.resupplyStops, bearCanNeed: s.bearCanNeed, mealsLocked: s.mealsLocked,
  }, onProgress)
  const { toughDays, toughDayNumbers, suggestedKcalByDay, suggestedAvgKcal } = useFoodSuggestions(plan, s.macroDefaults)
  const { totals } = useFoodTotals(s.meals)
  const headsUp = computeHeadsUp(plan, toughDays)

  return (
    <div className="flex-1 overflow-y-auto p-8 pb-20">
      <div className="grid gap-7 grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-[18px]">
          {(trip?.sharedWith?.length ?? 0) > 0 && (
            <p className="text-fine text-text-dim">Your food only — each person on this trip plans their own.</p>
          )}
          <TargetsCard
            typed={s.typed}
            defaults={s.macroDefaults}
            progress={daysOnTarget(s.meals, s.targets)}
            suggestedAvgKcal={suggestedAvgKcal}
            onTargetChange={s.setTarget}
          />
          <MealGrid
            meals={s.meals}
            targets={s.targets}
            suggestedKcalByDay={suggestedKcalByDay}
            toughDayNumbers={toughDayNumbers}
            onDayClick={s.setActiveDayIdx}
          />
          <ResupplySection
            waypoints={resupplyWaypoints}
            stops={s.resupplyStops}
            meals={s.meals}
            tripTitle={trip?.title ?? 'Untitled Trip'}
            onStopsChange={s.setResupplyStops}
            onRemoveWaypoint={canEdit ? handleRemoveWaypoint : undefined}
            onAddStop={canEdit ? () => onJump('route') : undefined}
          />
          <BearCanNeedCard need={s.bearCanNeed} onChange={canEdit ? s.setBearCanNeed : undefined} onJump={onJump} />
        </div>

        <FoodRightRail
          checklist={checklist}
          onToggleMealsLocked={() => s.setMealsLocked(v => !v)}
          totals={totals}
          headsUp={headsUp}
        />
      </div>

      <FoodDayDialog meals={s.meals} setMeals={s.setMeals} activeDayIdx={s.activeDayIdx} setActiveDayIdx={s.setActiveDayIdx} />
    </div>
  )
}
