import type { MacroTargets } from '../../types/auth'
import type { PlanData, StageId } from './types'
import type { StoredFood } from '../../lib/planFood'
import { effectiveTargets } from '../../lib/macroTargets'
import { groupItemsFrom, type Pack } from '../../lib/planGear'
import { DEFAULT_CHECKLIST as ROUTE_DEFAULT_CHECKLIST } from './stages/route/routeStage.helpers'
import { foodChecklistItems } from './stages/food/foodChecklist.helpers'
import { gearAdjustedFrom, gearChecklistItems } from './stages/gear/gearChecklist.helpers'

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
}

const EXPOSURE_WATER_ITEM = 'Exposure & water annotated'

function routeChecklist(plan: PlanData): ChecklistEntry[] {
  const validTexts = new Set(ROUTE_DEFAULT_CHECKLIST.map(c => c.text))
  const saved = plan.route?.checklist?.filter(c => validTexts.has(c.text))
  const rows = saved?.length ? saved : ROUTE_DEFAULT_CHECKLIST
  const segs = plan.route?.segments ?? []
  const exposureWaterDone = segs.length > 0 && segs.every(seg => !!seg.exposure && !!seg.water)
  return rows.map(c => ({ text: c.text, done: c.text === EXPOSURE_WATER_ITEM ? exposureWaterDone : c.done }))
}

function weatherChecklist(plan: PlanData): ChecklistEntry[] {
  const w = plan.weather
  return [
    { text: 'Historical climate reviewed', done: w?.historicalReviewed ?? false },
    { text: 'Forecast checked',            done: w?.forecastChecked ?? false },
    { text: 'Departure window assessed',   done: (w?.departureRisk ?? null) !== null },
  ]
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
    { text: 'Party size confirmed',   done: p?.partyConfirmed ?? false },
    { text: 'Walk-up backup planned', done: p?.backupPlanned ?? false },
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

/**
 * The checklist for one stage, or `null` when the stage has no saved checklist
 * yet (Depart only builds its own once opened) or has none at all (Journal).
 */
export function stageChecklist(id: StageId, plan: PlanData, ctx: ChecklistContext): ChecklistEntry[] | null {
  switch (id) {
    case 'route':   return routeChecklist(plan)
    case 'weather': return weatherChecklist(plan)
    case 'permits': return permitsChecklist(plan)
    case 'food':    return foodChecklist(plan, ctx)
    case 'gear':    return gearChecklist(plan, ctx)
    case 'depart':  return plan.depart?.checklist?.length ? plan.depart.checklist : null
    case 'journal': return null
  }
}

export type StageChecklists = Partial<Record<StageId, ChecklistEntry[] | null>>

export function allStageChecklists(ids: StageId[], plan: PlanData, ctx: ChecklistContext): StageChecklists {
  return Object.fromEntries(ids.map(id => [id, stageChecklist(id, plan, ctx)]))
}
