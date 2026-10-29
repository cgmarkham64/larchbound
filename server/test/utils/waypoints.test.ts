import { describe, expect, it } from 'vitest'
import { parseWaypoints, WAYPOINT_TYPES } from '../../src/utils/waypoints'
import { HttpError } from '../../src/utils/routeHelpers'

const valid = { id: 'w1', type: 'campsite', label: 'Lake camp', lat: 47.5, lon: -120.8 }

function rejection(value: unknown): HttpError {
  try {
    parseWaypoints(value)
  } catch (err) {
    if (err instanceof HttpError) return err
    throw err
  }
  throw new Error('expected parseWaypoints to throw')
}

describe('parseWaypoints', () => {
  it('accepts every known type, with and without the optional fields', () => {
    const waypoints = WAYPOINT_TYPES.map((type, i) => ({ ...valid, id: `w${i}`, type }))
    const withOptionals = { ...valid, notes: 'flat spot', photoId: 'p1' }
    expect(parseWaypoints([...waypoints, withOptionals])).toEqual([...waypoints, withOptionals])
  })

  it('accepts the coordinate extremes', () => {
    const corners = [{ ...valid, lat: 90, lon: 180 }, { ...valid, lat: -90, lon: -180 }]
    expect(parseWaypoints(corners)).toEqual(corners)
  })

  it('400s when the value is not an array', () => {
    expect(rejection({ 0: valid })).toMatchObject({ status: 400, message: 'waypoints must be an array' })
  })

  it('names the index and the allowed types for an unknown type', () => {
    const err = rejection([valid, { ...valid, type: 'volcano' }])
    expect(err.status).toBe(400)
    expect(err.message).toMatch(/^Waypoint 1 has unknown type \(expected one of: campsite,/)
  })

  it.each([
    ['lat above 90', { lat: 90.1 }],
    ['lat below -90', { lat: -91 }],
    ['lon above 180', { lon: 180.5 }],
    ['NaN lat', { lat: Number.NaN }],
    ['Infinity lon', { lon: Number.POSITIVE_INFINITY }],
    ['string lat', { lat: '47.5' }],
    ['numeric id', { id: 7 }],
    ['missing label', { label: undefined }],
    ['non-string notes', { notes: 3 }],
    ['null photoId', { photoId: null }],
  ])('400s as malformed for %s', (_case, override) => {
    expect(rejection([{ ...valid, ...override }])).toMatchObject({ status: 400, message: 'Waypoint 0 is malformed' })
  })

  it.each([[null], ['campsite'], [[valid]]])('400s for a non-object entry %j', (entry) => {
    expect(rejection([entry]).status).toBe(400)
  })
})
