// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import { buildMeta, computeStages, planFrom, planLoadFailure } from './planWizard.helpers'
import { createStages } from './constants'

function httpError(status: number) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, { status, statusText: '', headers: {}, config, data: {} })
}

describe('planLoadFailure', () => {
  it('tells a removed collaborator, a missing trip and anything else apart', () => {
    expect(planLoadFailure(httpError(403))).toBe('forbidden')
    expect(planLoadFailure(httpError(404))).toBe('not-found')
    expect(planLoadFailure(httpError(500))).toBe('error')
    expect(planLoadFailure(new Error('network down'))).toBe('error')
  })
})

describe('buildMeta', () => {
  it('summarises a dated trip', () => {
    expect(buildMeta({
      title: 'Enchantments', location: 'Leavenworth, WA', distanceMiles: 18, elevationGainFt: 4500,
      startDate: '2026-08-10T00:00:00.000Z', endDate: '2026-08-14T00:00:00.000Z',
    })).toEqual({
      title: 'Enchantments', location: 'Leavenworth, WA', dateRange: 'Aug 10, 2026 – Aug 14, 2026',
      miles: 18, elevGainFt: 4500, days: 5, weight: '—',
    })
  })

  it('fills placeholders for a bare trip', () => {
    expect(buildMeta({})).toEqual({
      title: 'Untitled Trip', location: '—', dateRange: '—', miles: null, elevGainFt: null, days: 0, weight: '—',
    })
  })

  it('needs both dates for a range', () => {
    expect(buildMeta({ startDate: '2026-08-10' })).toMatchObject({ dateRange: '—', days: 0 })
  })
})

describe('planFrom', () => {
  it('reads saved stages, or starts empty', () => {
    expect(planFrom({ planStages: { food: { bearCanNeed: 'required' } } })).toEqual({ food: { bearCanNeed: 'required' } })
    expect(planFrom({ planStages: undefined })).toEqual({})
    expect(planFrom(undefined)).toEqual({})
  })
})

describe('computeStages', () => {
  const base = createStages()
  const indexOf = (id: string) => base.findIndex((s) => s.id === id)

  it('seeds done/total from each checklist', () => {
    const stages = computeStages(base, { weather: [{ text: 'a', done: true }, { text: 'b', done: false }] }, {})
    expect(stages[indexOf('weather')]).toMatchObject({ done: 1, total: 2 })
  })

  it('keeps the default counts for a stage without a checklist', () => {
    const stages = computeStages(base, { gear: null }, {})
    expect(stages[indexOf('gear')]).toMatchObject({ done: 0, total: base[indexOf('gear')].total })
  })

  it('counts Gear toward progress from its checklist', () => {
    const stages = computeStages(base, { gear: [{ text: 'a', done: true }, { text: 'b', done: false }] }, {})
    expect(stages[indexOf('gear')]).toMatchObject({ done: 1, total: 2 })
    expect(base[indexOf('gear')].comingSoon).toBeFalsy()
  })

  it('lets live progress from an open stage win over the saved checklist', () => {
    const stages = computeStages(base, { food: [{ text: 'a', done: false }] }, { [indexOf('food')]: { done: 3, total: 4 } })
    expect(stages[indexOf('food')]).toMatchObject({ done: 3, total: 4 })
  })

  it('never mutates the base stages', () => {
    computeStages(base, { route: [{ text: 'a', done: true }] }, {})
    expect(base[indexOf('route')].done).toBe(0)
  })
})
