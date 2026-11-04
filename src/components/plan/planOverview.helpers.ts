import type { PlanCriticalDate, PlanData, Stage } from './types'
import { stageState } from './constants'
import { extractScanDates } from './stages/permits/criticalDates.helpers'

const MAX_UPCOMING_DATES = 4

// Shared by the overview header and body so the trip title lines up with the
// pipeline and panel; the column centers in wide windows.
export const OVERVIEW_COLUMN = 'w-full max-w-[1040px] mx-auto'

// The stage the overview focuses on by default: the first one with unfinished,
// unblocked work. Journal has no checklist, so it's only "next" once everything
// before it is done.
export function nextUpStage(stages: Stage[]): Stage {
  const open = stages.find(s => s.total > 0 && (stageState(s) === 'progress' || stageState(s) === 'idle'))
  return open ?? stages[stages.length - 1]
}

export function stageStatusText(stage: Stage): string {
  const state = stageState(stage)
  if (state === 'soon') return 'coming soon'
  if (state === 'blocked') return 'waiting'
  if (state === 'done') return 'done'
  if (stage.total === 0) return stage.id === 'journal' ? 'on trail' : 'not started'
  return `${stage.done} of ${stage.total}`
}

function startOfToday(nowMs: number): number {
  const d = new Date(nowMs)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

// Manual and permit critical dates from today on, soonest first.
export function upcomingDates(plan: PlanData, nowMs: number): PlanCriticalDate[] {
  const permits = plan.permits
  const all = [...(permits?.criticalDates ?? []), ...extractScanDates(permits?.permits ?? [])]
  const from = startOfToday(nowMs)
  return all
    .filter(d => d.dateMs >= from)
    .sort((a, b) => a.dateMs - b.dateMs)
    .slice(0, MAX_UPCOMING_DATES)
}
