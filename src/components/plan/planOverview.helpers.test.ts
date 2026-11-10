// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { nextUpStage, stageStatusText, upcomingDates } from './planOverview.helpers'
import { createStages } from './constants'
import { toDateMs } from './stages/permits/criticalDates.helpers'
import type { PlanCriticalDate, PlanData, Stage, StageId } from './types'

function withProgress(progress: Partial<Record<StageId, Partial<Stage>>>): Stage[] {
  return createStages().map((s) => ({ ...s, blocked: false, ...progress[s.id] }))
}

function critical(label: string, dateStr: string): PlanCriticalDate {
  return { id: label, dateMs: toDateMs(dateStr), hasTime: false, label, tone: 'amber', source: 'manual' }
}

describe('nextUpStage', () => {
  it('focuses the first stage with work left', () => {
    const stages = withProgress({ route: { done: 7, total: 7 }, weather: { done: 1, total: 3 } })
    expect(nextUpStage(stages).id).toBe('weather')
  })

  it('skips blocked stages', () => {
    const stages = withProgress({
      route: { done: 7, total: 7 }, weather: { done: 3, total: 3 }, permits: { done: 3, total: 3 },
      food: { done: 4, total: 4 }, gear: { blocked: true },
    })
    expect(nextUpStage(stages).id).toBe('depart')
  })

  it('lands on Gear once the stages before it are done', () => {
    const stages = withProgress({
      route: { done: 7, total: 7 }, weather: { done: 3, total: 3 }, permits: { done: 3, total: 3 },
      food: { done: 4, total: 4 },
    })
    expect(nextUpStage(stages).id).toBe('gear')
  })

  it('skips a coming-soon stage', () => {
    const stages = withProgress({
      route: { done: 7, total: 7 }, weather: { done: 3, total: 3 }, permits: { done: 3, total: 3 },
      food: { done: 4, total: 4 }, gear: { comingSoon: true, total: 0 },
    })
    expect(nextUpStage(stages).id).toBe('depart')
  })

  it('lands on the journal once everything else is done', () => {
    const done = Object.fromEntries(createStages().map((s) => [s.id, { done: s.total }]))
    expect(nextUpStage(withProgress(done)).id).toBe('journal')
  })
})

describe('stageStatusText', () => {
  const stage = (overrides: Partial<Stage>): Stage => ({ ...createStages()[0], blocked: false, ...overrides })

  it.each([
    ['coming soon', { comingSoon: true, done: 0, total: 0 }, 'coming soon'],
    ['blocked', { blocked: true }, 'waiting'],
    ['done', { done: 7, total: 7 }, 'done'],
    ['in progress', { done: 2, total: 7 }, '2 of 7'],
    ['not started', { done: 0, total: 7 }, '0 of 7'],
    ['no checklist yet', { done: 0, total: 0 }, 'not started'],
    ['journal', { id: 'journal', done: 0, total: 0 }, 'on trail'],
  ] as const)('%s → %s', (_label, overrides, expected) => {
    expect(stageStatusText(stage(overrides))).toBe(expected)
  })
})

describe('upcomingDates', () => {
  const now = toDateMs('2026-03-01', '15:00')

  it("merges manual and permit dates from today on, soonest first, at most four", () => {
    const plan: PlanData = {
      permits: {
        permitFree: false,
        criticalDates: [critical('Yesterday', '2026-02-28'), critical('Book shuttle', '2026-06-01'), critical('Today', '2026-03-01')],
        permits: [{
          id: 'p1', type: 'lottery', name: 'Enchantments', agency: 'USFS', why: '', fields: {}, party: 4,
          criticalDates: [critical('Draw date', '2026-03-10'), critical('Accept by', '2026-03-31'), critical('Season', '2026-05-15')],
        }],
      },
    }
    expect(upcomingDates(plan, now).map((d) => d.label)).toEqual([
      'Today', 'Draw date — Enchantments', 'Accept by — Enchantments', 'Season — Enchantments',
    ])
  })

  it('is empty without permits data', () => {
    expect(upcomingDates({}, now)).toEqual([])
  })
})
