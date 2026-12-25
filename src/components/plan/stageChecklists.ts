import type { MacroTargets } from '../../types/auth'
import type { PlanData, StageId } from './types'
import type { StoredFood } from '../../lib/planFood'
import { effectiveTargets } from '../../lib/macroTargets'
import { groupItemsFrom, type Pack } from '../../lib/planGear'
import { DEFAULT_CHECKLIST as ROUTE_DEFAULT_CHECKLIST } from './stages/route/routeStage.helpers'
import { foodChecklistItems } from './stages/food/foodChecklist.helpers'
import { gearAdjustedFrom, gearChecklistItems } from './stages/gear/gearChecklist.helpers'
import { weatherChecklistItems } from './stages/weather/weatherChecklist.helpers'
import { partyItems, personalItems } from './stages/depart/departChecklist.helpers'
import type { MyDepart } from '../../lib/planDepart'

// Derives each stage's checklist from saved plan data, mirroring what the stage
// itself shows, so the overview and stage rail stay accurate for stages the
// user hasn't opened this session.

export interface ChecklistEntry {
  text: string
  done: boolean
}

export interface ChecklistContext {
  /** Waypoint ids of the trip's resupply stops (from `trip.waypoints`). */
  resupplyWaypointIds: string[]
  /** Account-level macro defaults — Food follows each one the trip hasn't set itself. */
  macroDefaults?: MacroTargets
  /** The signed-in person's own food — Food progress is per person. */
  myFood?: StoredFood | null
  /** The signed-in person's own pack — Gear progress is per person too. */
  myGear?: Pack | null
  /** The signed-in person's own Depart list — Depart counts the party's list plus theirs. */
  myDepart?: MyDepart | null
}

const EXPOSURE_WATER_ITEM = 'Exposure & water annotated'
export const PARTY_CONFIRMED_ITEM = 'Party size confirmed'
export const BACKUP_PLANNED_ITEM = 'Walk-up backup planned'

function routeChecklist(plan: PlanData): ChecklistEntry[] {
  const validTexts = new Set(ROUTE_DEFAULT_CHECKLIST.map(c => c.text))
  const saved = plan.route?.checklist?.filter(c => validTexts.has(c.text))
  const rows = saved?.length ? saved : ROUTE_DEFAULT_CHECKLIST
  const segs = plan.route?.segments ?? []
  const exposureWaterDone = segs.length > 0 && segs.every(seg => !!seg.exposure && !!seg.water)
  return rows.map(c => ({ text: c.text, done: c.text === EXPOSURE_WATER_ITEM ? exposureWaterDone : c.done }))
}

function permitsChecklist(plan: PlanData): ChecklistEntry[] {
  const p = plan.permits
  if (p?.permitFree) {
    return [
      { text: 'Route reviewed for permits',      done: true },
      { text: 'Confirmed — no permits required', done: true },
    ]
  }
  return [
    { text: 'Permit added',           done: (p?.permits?.length ?? 0) > 0 },
    { text: PARTY_CONFIRMED_ITEM,     done: p?.partyConfirmed ?? false },
    { text: BACKUP_PLANNED_ITEM,      done: p?.backupPlanned ?? false },
  ]
}

function foodChecklist(plan: PlanData, ctx: ChecklistContext): ChecklistEntry[] {
  const f = ctx.myFood
  return foodChecklistItems({
    targets: effectiveTargets(f?.targets, ctx.macroDefaults),
    resupplyWaypointIds: ctx.resupplyWaypointIds,
    resupplyStops: f?.resupplyStops ?? [],
    bearCanNeed: plan.food?.bearCanNeed,
    mealsLocked: f?.mealsLocked ?? false,
  })
}

function gearChecklist(plan: PlanData, ctx: ChecklistContext): ChecklistEntry[] {
  return gearChecklistItems({
    pack: ctx.myGear,
    groupItems: groupItemsFrom(plan.gear),
    bearCanNeed: plan.food?.bearCanNeed,
    departureRisk: plan.weather?.departureRisk,
    gearAdjusted: gearAdjustedFrom(plan),
  })
}

/** The checklist for one stage, or `null` for a stage that has none (Journal). */
export function stageChecklist(id: StageId, plan: PlanData, ctx: ChecklistContext): ChecklistEntry[] | null {
  switch (id) {
    case 'route':   return routeChecklist(plan)
    case 'weather': return weatherChecklistItems(plan.weather)
    case 'permits': return permitsChecklist(plan)
    case 'food':    return foodChecklist(plan, ctx)
    case 'gear':    return gearChecklist(plan, ctx)
    case 'depart':  return [...partyItems(plan), ...personalItems(ctx.myDepart)]
    case 'journal': return null
  }
}

export type StageChecklists = Partial<Record<StageId, ChecklistEntry[] | null>>

export function allStageChecklists(ids: StageId[], plan: PlanData, ctx: ChecklistContext): StageChecklists {
  return Object.fromEntries(ids.map(id => [id, stageChecklist(id, plan, ctx)]))
}
