import type { MacroTargets } from '../../types/auth'
import type { PlanData, StageId } from './types'
import type { StoredFood } from '../../lib/planFood'
import { DEFAULT_CHECKLIST as ROUTE_DEFAULT_CHECKLIST } from './stages/route/routeStage.helpers'
import { isGearReviewNeeded } from './stages/weather/weatherStage.helpers'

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
  /** Account-level macro defaults, used by Food until the plan saves its own targets. */
  macroDefaults?: MacroTargets
  /** The signed-in person's own food — Food progress is per person. */
  myFood?: StoredFood | null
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
  const items: ChecklistEntry[] = [
    { text: 'Historical climate reviewed', done: w?.historicalReviewed ?? false },
    { text: 'Forecast checked',            done: w?.forecastChecked ?? false },
    { text: 'Departure window assessed',   done: (w?.departureRisk ?? null) !== null },
  ]
  if (isGearReviewNeeded(w?.departureRisk)) {
    items.push({ text: 'Gear adjusted for conditions', done: w?.gearAdjusted ?? false })
  }
  return items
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
  const targets = f?.targets ?? ctx.macroDefaults
  const stops = f?.resupplyStops ?? []
  const resupplyDone = ctx.resupplyWaypointIds.every(id => stops.find(s => s.id === id)?.status === 'shipped')
  return [
    { text: 'Daily calories set', done: (targets?.calories ?? '').trim() !== '' },
    { text: 'Protein target',     done: (targets?.protein ?? '').trim() !== '' },
    { text: 'Resupply confirmed', done: resupplyDone },
    { text: 'Bear-can need set',  done: !!plan.food?.bearCanNeed },
    { text: 'Trail meals locked', done: f?.mealsLocked ?? false },
  ]
}

/**
 * The checklist for one stage, or `null` when the stage has no saved checklist
 * yet (Gear and Depart only build theirs once opened) or has none at all (Journal).
 */
export function stageChecklist(id: StageId, plan: PlanData, ctx: ChecklistContext): ChecklistEntry[] | null {
  switch (id) {
    case 'route':   return routeChecklist(plan)
    case 'weather': return weatherChecklist(plan)
    case 'permits': return permitsChecklist(plan)
    case 'food':    return foodChecklist(plan, ctx)
    case 'gear':    return plan.gear?.unlockChecklist?.length ? plan.gear.unlockChecklist : null
    case 'depart':  return plan.depart?.checklist?.length ? plan.depart.checklist : null
    case 'journal': return null
  }
}

export type StageChecklists = Partial<Record<StageId, ChecklistEntry[] | null>>

export function allStageChecklists(ids: StageId[], plan: PlanData, ctx: ChecklistContext): StageChecklists {
  return Object.fromEntries(ids.map(id => [id, stageChecklist(id, plan, ctx)]))
}
