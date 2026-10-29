import { HTTP_FORBIDDEN, HTTP_NOT_FOUND, httpStatusOf } from '../../lib/utils'
import type { Trip } from '../../types'
import type { PlanData, PlanMeta, Stage } from './types'
import type { StageChecklists } from './stageChecklists'

export const ISO_DATE_LENGTH = 10
const DAY_MS = 86_400_000

export type PlanLoadFailure = 'forbidden' | 'not-found' | 'error'

/** Why a plan didn't load: access removed, the trip is gone (deleted, or a bad link), or anything else. */
export function planLoadFailure(error: unknown): PlanLoadFailure {
  const status = httpStatusOf(error)
  if (status === HTTP_FORBIDDEN) return 'forbidden'
  if (status === HTTP_NOT_FOUND) return 'not-found'
  return 'error'
}

function formatDateRange(start: string, end: string): string {
  const fmt = (d: string) =>
    new Date(d.slice(0, ISO_DATE_LENGTH) + 'T00:00:00').toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
    })
  return `${fmt(start)} – ${fmt(end)}`
}

function tripDays(start: string, end: string): number {
  return Math.round((new Date(end).getTime() - new Date(start).getTime()) / DAY_MS) + 1
}

export interface PlanMetaSource {
  title?: string
  location?: string
  startDate?: string
  endDate?: string
  distanceMiles?: number
  elevationGainFt?: number
}

export function buildMeta(trip: PlanMetaSource): PlanMeta {
  const hasDate = !!(trip.startDate && trip.endDate)
  return {
    title:      trip.title    ?? 'Untitled Trip',
    location:   trip.location ?? '—',
    dateRange:  hasDate ? formatDateRange(trip.startDate!, trip.endDate!) : '—',
    miles:      trip.distanceMiles   ?? null,
    elevGainFt: trip.elevationGainFt ?? null,
    days:       hasDate ? tripDays(trip.startDate!, trip.endDate!) : 0,
    weight:     '—',
  }
}

// planStages is stored as Mixed on the backend, so this is a genuine system-
// boundary cast rather than something a type guard can narrow further here.
export function planFrom(savedPlan: Pick<Trip, 'planStages'> | undefined): PlanData {
  return savedPlan ? (savedPlan.planStages as PlanData) ?? {} : {}
}

function seedStage(s: Stage, checklists: StageChecklists): Stage {
  const items = checklists[s.id]
  return items ? { ...s, done: items.filter(c => c.done).length, total: items.length } : s
}

// Derives each stage's done/total from its checklist (built from saved plan data), then overlays any live
// checkbox overrides so Overview/StageRail stay in sync without requiring the
// stage itself to have mounted yet.
export function computeStages(
  baseStages: Stage[],
  checklists: StageChecklists,
  progressOverrides: Record<number, { done: number; total: number }>,
): Stage[] {
  return baseStages.map((s, i) => {
    const seeded = seedStage(s, checklists)
    const override = progressOverrides[i]
    return override ? { ...seeded, ...override } : seeded
  })
}
