import type { GroupItem, Pack } from '../../../../lib/planGear'
import type { PlanData } from '../../types'
import { isGearReviewNeeded } from '../weather/weatherStage.helpers'

export const PACK_REVIEWED_ITEM = 'Pack reviewed for this trip'
export const CANISTER_ITEM = 'Bear-resistant storage packed'
export const CARRIERS_ITEM = 'Group gear has carriers'
export const CONDITIONS_ITEM = 'Gear adjusted for conditions'

const FOOD_STORAGE = 'food-storage'

export interface GearChecklistInput {
  pack: Pack | null | undefined
  groupItems: GroupItem[]
  bearCanNeed: NonNullable<PlanData['food']>['bearCanNeed']
  departureRisk: NonNullable<PlanData['weather']>['departureRisk'] | undefined
  gearAdjusted: boolean
}

/** The party's conditions tick: Gear's own, else one saved under Weather before the rebuild. */
export const gearAdjustedFrom = (plan: PlanData | undefined) => plan?.gear?.gearAdjusted ?? plan?.weather?.gearAdjusted ?? false

/** Food says the trip needs a bear canister (required, or recommended). */
export function canisterNeeded(need: string | undefined): need is 'required' | 'recommended' {
  return need === 'required' || need === 'recommended'
}

/** Food storage that's going: in the pack (not left home), or group gear someone carries. */
export function packedFoodStorage(pack: Pack | null | undefined, groupItems: GroupItem[]) {
  const mine = (pack?.items ?? []).filter((i) => i.category === FOOD_STORAGE && !i.leftHome)
  const group = groupItems.filter((i) => i.category === FOOD_STORAGE && i.carriedBySub)
  return [...mine, ...group]
}

/**
 * Bear-resistant storage is a commercial container marked hard-sided (a
 * canister) or soft-sided (an Ursack). Food storage with no sidedness recorded
 * doesn't count: homemade containers aren't something to encourage.
 */
export const isBearResistant = (item: { sidedness?: 'hard' | 'soft' }) => item.sidedness !== undefined

export const hasCanister = (pack: Pack | null | undefined, groupItems: GroupItem[]) =>
  packedFoodStorage(pack, groupItems).some(isBearResistant)

/**
 * The Gear stage's checklist. Items appear only when they apply: the canister
 * when Food says one's needed, carriers once there's group gear, conditions on
 * a moderate- or high-risk departure.
 */
export function gearChecklistItems(input: GearChecklistInput): Array<{ text: string; done: boolean }> {
  const { pack, groupItems, bearCanNeed, departureRisk, gearAdjusted } = input
  // A pack copied in automatically only counts once its owner has looked at it.
  const packed = (pack?.items ?? []).some((i) => !i.leftHome) && (pack?.reviewed ?? false)
  return [
    { text: PACK_REVIEWED_ITEM, done: packed },
    ...(canisterNeeded(bearCanNeed) ? [{ text: CANISTER_ITEM, done: hasCanister(pack, groupItems) }] : []),
    ...(groupItems.length > 0 ? [{ text: CARRIERS_ITEM, done: groupItems.every((i) => i.carriedBySub) }] : []),
    ...(isGearReviewNeeded(departureRisk) ? [{ text: CONDITIONS_ITEM, done: gearAdjusted }] : []),
  ]
}
