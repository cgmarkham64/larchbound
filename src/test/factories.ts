import { AxiosError, AxiosHeaders } from 'axios'
import type { JournalDay, Trip } from '../types'

let nextId = 1

/** What axios rejects with when the server answers with this status and body. */
export function makeHttpError(status: number, data: unknown = {}): AxiosError {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_REQUEST', config, null, { status, statusText: '', headers: {}, config, data })
}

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

/** A minimal journal entry: day 1 of `makeTrip()`'s dates. */
export function makeJournalDay(overrides: Partial<JournalDay> = {}): JournalDay {
  return {
    _id: `journal-${nextId++}`,
    tripId: 'trip-1',
    date: '2026-08-10T00:00:00.000Z',
    dayNumber: 1,
    body: 'Up and over the pass.',
    ...overrides,
  }
}
