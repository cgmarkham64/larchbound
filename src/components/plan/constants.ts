import type { Stage, StageId } from './types'

// Static metadata — use for label/length lookups only, never mutate.
export const STAGES: Stage[] = [
  { id: 'route',   n: '01', label: 'Route',              sub: 'Where',          done: 0, total: 7 },
  { id: 'weather', n: '02', label: 'Weather',            sub: 'Forecast',        done: 0, total: 3 },
  { id: 'permits', n: '03', label: 'Partners & Permits', sub: 'Party & Access', done: 0, total: 3 },
  { id: 'food',    n: '04', label: 'Food',    sub: 'Calories & meals',     done: 0, total: 4 },
  { id: 'gear',    n: '05', label: 'Gear',    sub: 'Loadout',         done: 0, total: 1 },
  { id: 'depart',  n: '06', label: 'Depart',  sub: 'Take it with',    done: 0, total: 4 },
  { id: 'journal', n: '07', label: 'Journal', sub: 'Trip report',     done: 0, total: 0 },
]

// Use this to initialise per-instance mutable stage state in PlanWizard.
export function createStages(): Stage[] {
  return STAGES.map(s => ({ ...s }))
}

export const STAGE_TITLES: Record<StageId, string> = {
  route:   'Pick your route.',
  weather: 'Check the forecast.',
  permits: 'Partners & permits.',
  food:    'Plan the food.',
  gear:    'Pack the gear.',
  depart:  'Take the plan with you.',
  journal: 'Write the trip report.',
}

export const STAGE_SUBS: Record<StageId, string> = {
  route:   'Define entry, exit, and the line through. Mileage and gain auto-tally.',
  weather: 'Historical climate, sunrise/sunset, live forecast, and departure window.',
  permits: "Add your partners, then lock down permits and access for your party size. We'll surface critical dates.",
  food:    'Calorie targets and meal planning. Resupply stops are optional — add one on the route map for longer trips.',
  gear:    'Start from one of your loadouts, change it for this trip, and split the group gear.',
  depart:  "The last check before the trailhead: what's left, what to bring, what to print.",
  journal: 'Day-by-day conditions, notes, photos, wildlife, and companions.',
}

export const STAGE_DESCRIPTIONS: Record<StageId, string> = {
  route:   'Entry and exit trailheads, segments with mileage and elevation gain, and GPS source files for the map and elevation profile.',
  weather: 'Historical monthly climate normals, per-day sunrise and sunset, 10-day live forecast within 14 days of departure, and a synthesised go/caution/delay window.',
  permits: 'Invite your trip partners, then handle every permit, pass, and access requirement — lottery windows, reservation dates, party sizes, and zone assignments.',
  food:    'Calorie targets and meal planning for each day, bear canister need, and resupply logistics when a longer trip needs a stop.',
  gear:    'Your own pack, copied from a loadout and changed for this trip, plus the group gear and who carries it. Partners see each other\'s pack weights, never their lists.',
  depart:  "What's still open in the earlier stages, the party's and your own before-you-leave lists, emergency contacts, and printouts to take on trail or leave at home.",
  journal: 'Day-by-day entries once the trip is underway. Unlocks when your trip status moves to On Trail.',
}

export function stageState(s: Stage) {
  if (s.blocked) return 'blocked'
  if (s.done >= s.total && s.total > 0) return 'done'
  if (s.done > 0) return 'progress'
  return 'idle'
}