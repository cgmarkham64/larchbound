// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { haversineMeters, haversineMiles, haversinePathMiles } from './geo'

describe('haversine', () => {
  it('is zero between a point and itself', () => {
    expect(haversineMeters(47.5, -120.8, 47.5, -120.8)).toBe(0)
  })

  it('measures one degree of latitude as ~111.2 km', () => {
    expect(haversineMeters(47, -120, 48, -120)).toBeCloseTo(111_195, -1)
  })

  it('shrinks a degree of longitude with latitude', () => {
    expect(haversineMiles(0, 0, 0, 1)).toBeCloseTo(69.09, 1)
    expect(haversineMiles(60, 0, 60, 1)).toBeCloseTo(34.55, 1)
  })

  it('matches a known city pair: Seattle → Portland ≈ 145 mi', () => {
    expect(haversineMiles(47.6062, -122.3321, 45.5152, -122.6784)).toBeCloseTo(145, 0)
  })

  it('sums a path leg by leg', () => {
    expect(haversinePathMiles([[47, -120], [47.5, -120], [48, -120]])).toBeCloseTo(haversineMiles(47, -120, 48, -120), 6)
    expect(haversinePathMiles([[47, -120]])).toBe(0)
    expect(haversinePathMiles([])).toBe(0)
  })
})
