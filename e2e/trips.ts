import type { APIRequestContext, APIResponse } from '@playwright/test'
import { apiAs, expect } from './fixtures'
import type { TestUser } from './fixtures'
import { isoDateFromToday } from './dates'

export type ShareRole = 'read' | 'edit'

export interface SeededTrip {
  _id: string
  title: string
  location: string
}

// A past, finished trip: `complete` trips open in TripDetail on /trips, not the plan wizard.
const DEFAULT_TRIP = {
  title: 'Goat Rocks Traverse',
  location: 'Goat Rocks Wilderness, WA',
  startDate: isoDateFromToday(-10),
  endDate: isoDateFromToday(-8),
  status: 'complete',
}

/** Runs `fn` with a request context authed as `user`, and always disposes it. */
async function withApi<T>(user: TestUser, fn: (api: APIRequestContext) => Promise<T>): Promise<T> {
  const api = await apiAs(user)
  try {
    return await fn(api)
  } finally {
    await api.dispose()
  }
}

async function okJson<T>(res: APIResponse): Promise<T> {
  expect(res.ok(), await res.text()).toBe(true)
  return res.json()
}

export function seedTrip(owner: TestUser, overrides: Partial<typeof DEFAULT_TRIP> = {}): Promise<SeededTrip> {
  return withApi(owner, async (api) =>
    okJson<SeededTrip>(await api.post('/api/trips', { data: { ...DEFAULT_TRIP, ...overrides } })))
}

export function inviteToTrip(owner: TestUser, tripId: string, invitee: TestUser, role: ShareRole = 'edit') {
  return withApi(owner, async (api) => {
    await okJson(await api.post(`/api/trips/${tripId}/share`, { data: { sub: invitee.user.id, role } }))
  })
}

interface NotificationRow {
  _id: string
  type: string
  tripId: string
  status?: string
}

export function notificationsFor(user: TestUser): Promise<NotificationRow[]> {
  return withApi(user, async (api) => okJson<NotificationRow[]>(await api.get('/api/notifications')))
}

/** The invitee's pending invite to `tripId`, if there is one. */
export async function pendingInviteTo(user: TestUser, tripId: string) {
  const notes = await notificationsFor(user)
  return notes.find((n) => n.type === 'trip_share_invite' && n.tripId === tripId && n.status === 'pending')
}

export async function acceptInviteTo(invitee: TestUser, tripId: string) {
  const invite = await pendingInviteTo(invitee, tripId)
  expect(invite, `no pending invite to ${tripId}`).toBeDefined()
  await withApi(invitee, async (api) => {
    await okJson(await api.post(`/api/notifications/${invite?._id}/accept`))
  })
}

/** A trip `owner` has shared with `member`, invite already accepted. */
export async function seedSharedTrip(owner: TestUser, member: TestUser, role: ShareRole = 'edit') {
  const trip = await seedTrip(owner)
  await inviteToTrip(owner, trip._id, member, role)
  await acceptInviteTo(member, trip._id)
  return trip
}

export function getTripStatus(user: TestUser, tripId: string): Promise<number> {
  return withApi(user, async (api) => (await api.get(`/api/trips/${tripId}`)).status())
}
