// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  cToF, fmtDist, fmtElevAbs, fmtElevGain, fmtElevLoss, fmtTemp, fmtWind, fromDisplayDist, fromDisplayElevGain,
  fromDisplayTemp, fToC, ftToM, kmhToMph, kmToMiles, milesToKm, mphToKmh, mToFt, toDisplayDist, toDisplayElevGain,
  toDisplayTemp, fmtItemWeight, fmtTotalWeight, toDisplayItemWeight, fromDisplayItemWeight, gToOz, ozToG,
} from './units'

describe('conversions', () => {
  it('hits known reference points', () => {
    expect(fToC(32)).toBe(0)
    expect(cToF(100)).toBe(212)
    expect(milesToKm(1)).toBeCloseTo(1.609, 3)
    expect(mToFt(1000)).toBeCloseTo(3280.84, 2)
    expect(mphToKmh(10)).toBeCloseTo(16.09, 2)
  })

  it.each([
    ['°F ↔ °C', fToC, cToF, 41.3],
    ['mi ↔ km', milesToKm, kmToMiles, 12.7],
    ['ft ↔ m', ftToM, mToFt, 4521],
    ['mph ↔ km/h', mphToKmh, kmhToMph, 22.5],
  ])('round-trips %s without loss', (_label, to, from, value) => {
    expect(from(to(value))).toBeCloseTo(value, 9)
  })
})

describe('display formatters', () => {
  it('formats temperatures, rounded', () => {
    expect(fmtTemp(41.6, 'imperial')).toBe('42°F')
    expect(fmtTemp(41, 'metric')).toBe('5°C')
  })

  it('formats distances, with a dash for unknown', () => {
    expect(fmtDist(6.54, 'imperial')).toBe('6.5 mi')
    expect(fmtDist(10, 'metric', 0)).toBe('16 km')
    expect(fmtDist(null, 'imperial')).toBe('—')
    expect(fmtDist(undefined, 'metric')).toBe('—')
  })

  it('formats elevations with signs and separators', () => {
    expect(fmtElevGain(4500, 'imperial')).toBe('+4,500 ft')
    expect(fmtElevGain(4500, 'metric')).toBe('+1,372 m')
    expect(fmtElevGain(null, 'imperial')).toBe('—')
    expect(fmtElevLoss(3200, 'imperial')).toBe('-3,200 ft')
    expect(fmtElevLoss(3200, 'metric')).toBe('-975 m')
    expect(fmtElevAbs(8123.6, 'imperial')).toBe('8,124 ft')
    expect(fmtElevAbs(8123.6, 'metric')).toBe('2,476 m')
  })

  it('formats wind, rounded', () => {
    expect(fmtWind(19.6, 'imperial')).toBe('20 mph')
    expect(fmtWind(20, 'metric')).toBe('32 km/h')
  })
})

describe('form values', () => {
  it('shows stored imperial values in the user units and reads them back', () => {
    expect(toDisplayDist(10, 'metric')).toBe('16.09')
    expect(toDisplayDist(10, 'imperial')).toBe('10')
    expect(fromDisplayDist(16.09, 'metric')).toBeCloseTo(10, 2)
    expect(toDisplayElevGain(4500, 'metric')).toBe('1372')
    expect(fromDisplayElevGain(1372, 'metric')).toBeCloseTo(4501.3, 1)
    expect(toDisplayTemp(50, 'metric')).toBe('10')
    expect(fromDisplayTemp(10, 'metric')).toBe(50)
    expect(fromDisplayTemp(50, 'imperial')).toBe(50)
  })
})

describe('gear weights', () => {
  it('formats one item in ounces or grams', () => {
    expect(fmtItemWeight(1110, 'imperial')).toBe('39.2 oz')
    expect(fmtItemWeight(1110.4, 'metric')).toBe('1,110 g')
    expect(fmtItemWeight(null, 'imperial')).toBe('—')
  })

  it('formats totals in pounds or kilograms', () => {
    expect(fmtTotalWeight(5503, 'imperial')).toBe('12.1 lb')
    expect(fmtTotalWeight(5503, 'metric')).toBe('5.50 kg')
  })

  it('round-trips the input value through grams', () => {
    expect(fromDisplayItemWeight(Number(toDisplayItemWeight(1050, 'imperial')), 'imperial')).toBeCloseTo(1050, -1)
    expect(fromDisplayItemWeight(Number(toDisplayItemWeight(1050, 'metric')), 'metric')).toBe(1050)
    expect(ozToG(gToOz(938))).toBeCloseTo(938, 9)
  })
})
