import type { PlanData, StageId } from '../../types'
import { groupItemsFrom } from '../../../../lib/planGear'
import { DEFAULT_CHECKLIST as ROUTE_DEFAULT_CHECKLIST } from '../route/routeStage.helpers'
import { FORECAST_ITEM, HISTORICAL_ITEM } from '../weather/weatherChecklist.helpers'
import { CONDITIONS_ITEM } from '../gear/gearChecklist.helpers'
import { BACKUP_PLANNED_ITEM, PARTY_CONFIRMED_ITEM } from '../../stageChecklists'

// Depart can tick an earlier stage's item only when it's a plain "I did this"
// flag on the shared plan. Items worked out from data (a permit added, a pack
// reviewed) and anything personal (Food, the pack) are fixed in their own stage.

type Patch = Partial<PlanData>

const isKeyOf = <T extends object>(obj: T, key: string): key is Extract<keyof T, string> => Object.hasOwn(obj, key)

function routeTick(plan: PlanData, text: string, done: boolean): Patch | null {
  const row = ROUTE_DEFAULT_CHECKLIST.find(c => c.text === text)
  if (!plan.route || !row || row.readonly) return null
  const validTexts = new Set(ROUTE_DEFAULT_CHECKLIST.map(c => c.text))
  const saved = plan.route.checklist?.filter(c => validTexts.has(c.text))
  const rows = saved?.length ? saved : ROUTE_DEFAULT_CHECKLIST
  return { route: { ...plan.route, checklist: rows.map(c => c.text === text ? { ...c, done } : c) } }
}

const WEATHER_FLAGS = { [HISTORICAL_ITEM]: 'historicalReviewed', [FORECAST_ITEM]: 'forecastChecked' } as const

function weatherTick(plan: PlanData, text: string, done: boolean): Patch | null {
  const flag = isKeyOf(WEATHER_FLAGS, text) ? WEATHER_FLAGS[text] : undefined
  return plan.weather && flag ? { weather: { ...plan.weather, [flag]: done } } : null
}

const PERMIT_FLAGS = { [PARTY_CONFIRMED_ITEM]: 'partyConfirmed', [BACKUP_PLANNED_ITEM]: 'backupPlanned' } as const

function permitsTick(plan: PlanData, text: string, done: boolean): Patch | null {
  const flag = isKeyOf(PERMIT_FLAGS, text) ? PERMIT_FLAGS[text] : undefined
  return plan.permits && flag ? { permits: { ...plan.permits, [flag]: done } } : null
}

function gearTick(plan: PlanData, text: string, done: boolean): Patch | null {
  if (text !== CONDITIONS_ITEM) return null
  return { gear: { ...plan.gear, groupItems: groupItemsFrom(plan.gear), gearAdjusted: done } }
}

/**
 * The plan patch that sets an earlier stage's checklist item to `done`, or
 * `null` when Depart can't tick it and should send the person to that stage.
 */
export function stageTickPatch(stage: StageId, text: string, plan: PlanData, done: boolean): Patch | null {
  switch (stage) {
    case 'route':   return routeTick(plan, text, done)
    case 'weather': return weatherTick(plan, text, done)
    case 'permits': return permitsTick(plan, text, done)
    case 'gear':    return gearTick(plan, text, done)
    default:        return null
  }
}
