// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  buildCustomDraftDate, buildDraftDates, buildPermitFromDraft, permitFormFieldDefaults, toCriticalDates,
} from './freeformDialog.helpers'
import { toDateMs } from './criticalDates.helpers'
import type { DraftDate } from './freeformDialog.types'
import type { Permit } from './permitsStage.types'
import type { PlanCriticalDate } from '../../types'

const SAVED: Permit = {
  id: 'p1', type: 'zonenights', name: 'Enchantments', agency: 'USFS', why: 'Core zone overnight',
  fields: { 'Confirmation #': 'ABC123', 'Trailhead': 'Snow Lakes', 'Group': 'A' }, party: 4,
  zones: [{ night: 1, zone: 'Core', status: 'available' }], url: 'https://recreation.gov/x',
  zoneId: 'enchantments', confidence: 'high', autoDetected: true, zoneWarnings: ['Bear can required'],
}

function draftDate(overrides: Partial<DraftDate>): DraftDate {
  return { key: 'k', label: 'Label', dateStr: '', timeStr: '', tone: 'amber', isPreset: false, ...overrides }
}

function criticalDate(label: string, dateMs: number, hasTime = false): PlanCriticalDate {
  return { id: label, dateMs, hasTime, label, tone: 'sky', source: 'permit' }
}

const draftParams = (overrides: Partial<Parameters<typeof buildPermitFromDraft>[0]> = {}) => ({
  selectedType: 'zonenights' as const, name: 'Enchantments', agency: 'USFS', notes: 'Core zone overnight',
  confirmNum: '', trailhead: '', partySize: 4, draftZones: [], url: '', draftDates: [],
  ...overrides,
})

describe('permitFormFieldDefaults', () => {
  it('starts blank for a new permit', () => {
    expect(permitFormFieldDefaults()).toEqual({
      name: '', agency: '', url: '', confirmNum: '', trailhead: '', notes: '', draftZones: [],
    })
  })

  it('fills the form from a saved permit', () => {
    expect(permitFormFieldDefaults(SAVED)).toEqual({
      name: 'Enchantments', agency: 'USFS', url: 'https://recreation.gov/x', confirmNum: 'ABC123',
      trailhead: 'Snow Lakes', notes: 'Core zone overnight', draftZones: [{ zone: 'Core', status: 'available' }],
    })
  })
})

describe('buildDraftDates', () => {
  it("lists the type's preset dates, empty, for a new permit", () => {
    const rows = buildDraftDates('lottery', [])
    expect(rows.map((r) => r.label)).toEqual(['Application opens', 'Application closes', 'Draw date', 'Acceptance deadline'])
    expect(rows.every((r) => r.isPreset && r.dateStr === '')).toBe(true)
  })

  it('fills presets from saved dates and keeps custom ones after them', () => {
    const rows = buildDraftDates('lottery', [
      criticalDate('Draw date', toDateMs('2026-03-01', '09:00'), true),
      criticalDate('Book shuttle', toDateMs('2026-06-01')),
    ])
    expect(rows.find((r) => r.label === 'Draw date')).toMatchObject({ dateStr: '2026-03-01', timeStr: '09:00', tone: 'sky' })
    expect(rows.at(-1)).toMatchObject({ label: 'Book shuttle', dateStr: '2026-06-01', timeStr: '', isPreset: false })
  })
})

describe('buildCustomDraftDate', () => {
  it('trims the label', () => {
    expect(buildCustomDraftDate({ label: '  Book shuttle ', date: '2026-06-01', time: '', tone: 'pine' }, 0))
      .toMatchObject({ label: 'Book shuttle', dateStr: '2026-06-01', tone: 'pine', isPreset: false })
  })
})

describe('toCriticalDates', () => {
  it('keeps only rows with a date and a label', () => {
    const dates = toCriticalDates('p1', [
      draftDate({ key: 'draw_date', label: 'Draw date', dateStr: '2026-03-01', isPreset: true }),
      draftDate({ label: 'No date yet' }),
      draftDate({ label: '  ', dateStr: '2026-04-01' }),
    ])
    expect(dates).toEqual([{
      id: 'pcd_p1_draw_date', dateMs: toDateMs('2026-03-01'), hasTime: false,
      label: 'Draw date', tone: 'amber', source: 'permit',
    }])
  })

  it('records a time when one was entered', () => {
    const [d] = toCriticalDates('p1', [draftDate({ dateStr: '2026-03-01', timeStr: '07:00' })])
    expect(d).toMatchObject({ dateMs: toDateMs('2026-03-01', '07:00'), hasTime: true })
  })
})

describe('buildPermitFromDraft', () => {
  it('builds a new permit with trimmed fields', () => {
    const permit = buildPermitFromDraft(draftParams({
      selectedType: 'reservation', name: ' Whitney ', confirmNum: ' XYZ ', url: '  ',
    }))
    expect(permit).toMatchObject({ type: 'reservation', name: 'Whitney', fields: { 'Confirmation #': 'XYZ' }, url: undefined })
    expect(permit.id).toMatch(/^custom_/)
  })

  it("keeps a saved permit's id, detection info and other fields when edited", () => {
    const permit = buildPermitFromDraft(draftParams({ initialPermit: SAVED, confirmNum: 'NEW1', trailhead: 'Snow Lakes' }))
    expect(permit).toMatchObject({
      id: 'p1', zoneId: 'enchantments', confidence: 'high', autoDetected: true, zoneWarnings: ['Bear can required'],
      fields: { 'Confirmation #': 'NEW1', 'Trailhead': 'Snow Lakes', 'Group': 'A' },
    })
  })

  // Regression: blank form fields used to fall back to the saved values.
  it('removes a confirmation # or trailhead the user cleared, keeping other fields', () => {
    const permit = buildPermitFromDraft(draftParams({ initialPermit: SAVED, confirmNum: '  ', trailhead: '' }))
    expect(permit.fields).toEqual({ 'Group': 'A' })
  })

  it('numbers zone nights from the non-blank draft zones', () => {
    const permit = buildPermitFromDraft(draftParams({
      draftZones: [{ zone: 'Core', status: 'limited' }, { zone: ' ', status: 'available' }, { zone: 'Colchuck ', status: 'sold_out' }],
    }))
    expect(permit.zones).toEqual([
      { night: 1, zone: 'Core', status: 'limited' },
      { night: 2, zone: 'Colchuck', status: 'sold_out' },
    ])
  })

  it('leaves saved zones alone for types without a zone builder', () => {
    const permit = buildPermitFromDraft(draftParams({ initialPermit: SAVED, selectedType: 'reservation' }))
    expect(permit.zones).toEqual(SAVED.zones)
  })
})
