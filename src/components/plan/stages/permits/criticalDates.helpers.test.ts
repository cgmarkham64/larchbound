// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  extractScanDates, formatCriticalDate, formatDateOnly, toDateInputValue, toDateMs, toTimeInputValue,
} from './criticalDates.helpers'
import { mergeCriticalDates } from './criticalDatesCard.helpers'
import type { PlanCriticalDate, PlanPermitEntry } from '../../types'

function date(label: string, dateStr: string, overrides: Partial<PlanCriticalDate> = {}): PlanCriticalDate {
  return { id: label, dateMs: toDateMs(dateStr), hasTime: false, label, tone: 'amber', source: 'manual', ...overrides }
}

function permit(id: string, name: string, criticalDates: PlanCriticalDate[]): PlanPermitEntry {
  return { id, type: 'lottery', name, agency: 'USFS', why: '', fields: {}, party: 4, criticalDates }
}

describe('date input values', () => {
  it('round-trips a local date and time through epoch ms', () => {
    const ms = toDateMs('2026-02-15', '07:30')
    expect(toDateInputValue(ms)).toBe('2026-02-15')
    expect(toTimeInputValue(ms)).toBe('07:30')
  })

  it('defaults to local midnight without a time', () => {
    expect(toTimeInputValue(toDateMs('2026-02-15'))).toBe('00:00')
  })
})

describe('formatting', () => {
  it('shows a dash for a missing or invalid date', () => {
    expect(formatDateOnly(0)).toBe('—')
    expect(formatDateOnly(NaN)).toBe('—')
    expect(formatCriticalDate(date('x', '2026-02-15', { dateMs: NaN }))).toBe('—')
  })

  it('includes the time only when the date has one', () => {
    const withTime = formatCriticalDate(date('x', '2026-02-15', { dateMs: toDateMs('2026-02-15', '07:30'), hasTime: true }))
    const dateOnly = formatCriticalDate(date('x', '2026-02-15'))
    // The runtime locale decides the exact format, e.g. "7:30 AM" or "07:30".
    expect(withTime).toContain('7:30')
    expect(dateOnly).not.toMatch(/\d:\d\d/)
    expect(dateOnly).toBe(formatDateOnly(toDateMs('2026-02-15')))
  })
})

describe('extractScanDates', () => {
  it("rolls up every permit's dates, tagged with the permit name", () => {
    const dates = extractScanDates([
      permit('p1', 'Enchantments', [date('Draw date', '2026-03-01')]),
      permit('p2', 'Mt Whitney', [date('Application closes', '2026-02-15')]),
    ])
    expect(dates.map((d) => [d.id, d.label, d.source])).toEqual([
      ['permit__p1__Draw date', 'Draw date — Enchantments', 'permit'],
      ['permit__p2__Application closes', 'Application closes — Mt Whitney', 'permit'],
    ])
  })

  it('skips dates that were never filled in', () => {
    expect(extractScanDates([permit('p1', 'Enchantments', [date('Draw date', '2026-03-01', { dateMs: 0 })])])).toEqual([])
  })

  it('handles permits with no dates', () => {
    expect(extractScanDates([{ ...permit('p1', 'x', []), criticalDates: undefined }])).toEqual([])
  })
})

describe('mergeCriticalDates', () => {
  it('sorts permit and manual dates together, earliest first', () => {
    const merged = mergeCriticalDates(
      [date('Draw date — Enchantments', '2026-03-01')],
      [date('Book shuttle', '2026-02-01'), date('Pick up permit', '2026-07-01')],
    )
    expect(merged.map((d) => d.label)).toEqual(['Book shuttle', 'Draw date — Enchantments', 'Pick up permit'])
  })

  it('drops a manual date that repeats a permit date on the same day', () => {
    const merged = mergeCriticalDates([date('Draw date — Enchantments', '2026-03-01')], [date('draw date', '2026-03-01')])
    expect(merged).toHaveLength(1)
    expect(merged[0].label).toBe('Draw date — Enchantments')
  })

  it('keeps same-named dates on different days', () => {
    expect(mergeCriticalDates([], [date('Check in', '2026-03-01'), date('Check in', '2026-03-02')])).toHaveLength(2)
  })
})
