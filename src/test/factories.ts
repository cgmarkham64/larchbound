import type { Trip } from '../types'

let nextId = 1

/** A minimal valid Trip; each call gets a fresh id. */
export function makeTrip(overrides: Partial<Trip> = {}): Trip {
  const id = `trip-${nextId++}`
  return {
    _id: id,
    title: 'Enchantments',
    location: 'Leavenworth, WA',
    startDate: '2026-08-10T00:00:00.000Z',
    endDate: '2026-08-14T00:00:00.000Z',
    status: 'planning',
    ownerSub: 'owner-sub',
    sharedWith: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}
