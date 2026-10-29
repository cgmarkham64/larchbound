import type { Express } from 'express'
import { Trip } from '../src/models/Trip'
import { UserProfile } from '../src/models/UserProfile'
import { authed, tokenFor, type AuthedClient } from './helpers'

// Mirrors server/scripts/seed-test-users.ts (owner / editor / viewer), plus a
// stranger with no access to anything.
export const USERS = {
  owner: { sub: 'owner-sub', name: 'Test Owner', email: 'owner@larchbound.test' },
  editor: { sub: 'editor-sub', name: 'Test Editor', email: 'editor@larchbound.test' },
  viewer: { sub: 'viewer-sub', name: 'Test Viewer', email: 'viewer@larchbound.test' },
  stranger: { sub: 'stranger-sub', name: 'Test Stranger', email: 'stranger@larchbound.test' },
} as const

export type Role = keyof typeof USERS

/** UserProfiles for every fixture user — share lookups and name population need them. */
export function seedProfiles() {
  return UserProfile.insertMany(Object.values(USERS))
}

/** A signed-in supertest client per fixture user. */
export function clientsFor(app: Express): Record<Role, AuthedClient> {
  const clientFor = ({ sub, name, email }: (typeof USERS)[Role]) => authed(app, tokenFor(sub, name, email))
  return {
    owner: clientFor(USERS.owner),
    editor: clientFor(USERS.editor),
    viewer: clientFor(USERS.viewer),
    stranger: clientFor(USERS.stranger),
  }
}

export const tripBody = {
  title: 'Enchantments',
  startDate: '2026-09-10',
  endDate: '2026-09-13',
  location: 'Alpine Lakes Wilderness',
}

/** The owner's trip, already shared with the editor (edit) and viewer (read). */
export async function seedSharedTrip(overrides: Record<string, unknown> = {}) {
  const trip = await Trip.create({
    ...tripBody,
    ownerSub: USERS.owner.sub,
    sharedWith: [{ sub: USERS.editor.sub, role: 'edit' }, { sub: USERS.viewer.sub, role: 'read' }],
    ...overrides,
  })
  return String(trip._id)
}
