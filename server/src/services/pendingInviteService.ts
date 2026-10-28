import { Notification } from '../models/Notification'
import { UserProfile } from '../models/UserProfile'

const SHARE_INVITE_TYPE = 'trip_share_invite'
const PENDING_STATUS = 'pending'

export type PendingInvite = { sub: string; name: string; role: string }

type InviteRow = { toSub: string; tripId: string; role?: string }

async function namesBySub(subs: string[]): Promise<Map<string, string>> {
  if (subs.length === 0) return new Map()
  const users = await UserProfile.find({ sub: { $in: subs } })
    .select('sub name')
    .lean<{ sub: string; name: string }[]>()
  return new Map(users.map((u) => [u.sub, u.name]))
}

/** Pending share invites for the given trips, grouped by trip id. */
async function pendingInvitesByTrip(tripIds: string[]): Promise<Map<string, PendingInvite[]>> {
  const byTrip = new Map<string, PendingInvite[]>()
  if (tripIds.length === 0) return byTrip
  const rows = await Notification.find({ tripId: { $in: tripIds }, type: SHARE_INVITE_TYPE, status: PENDING_STATUS })
    .select('toSub tripId role')
    .lean<InviteRow[]>()
  const names = await namesBySub([...new Set(rows.map((r) => r.toSub))])
  for (const row of rows) {
    const invite = { sub: row.toSub, name: names.get(row.toSub) ?? 'Unknown', role: row.role ?? 'edit' }
    byTrip.set(row.tripId, [...(byTrip.get(row.tripId) ?? []), invite])
  }
  return byTrip
}

/**
 * Adds `pendingInvites` to the trips the caller owns, so the party list survives
 * a reload before invitees accept. Collaborators never see who else is invited.
 */
export async function withPendingInvites<T extends { _id: unknown; ownerSub: string }>(
  trips: T[],
  sub: string,
): Promise<Array<T & { pendingInvites?: PendingInvite[] }>> {
  const ownedIds = trips.filter((t) => t.ownerSub === sub).map((t) => String(t._id))
  const byTrip = await pendingInvitesByTrip(ownedIds)
  return trips.map((t) => (t.ownerSub === sub ? { ...t, pendingInvites: byTrip.get(String(t._id)) ?? [] } : t))
}
