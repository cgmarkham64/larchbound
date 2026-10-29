import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app'
import { Notification } from '../../src/models/Notification'
import { setupTestDb } from '../helpers'
import { clientsFor, USERS } from '../fixtures'

setupTestDb()

const app = createApp()
const as = clientsFor(app)

function note(overrides: Record<string, unknown>) {
  return Notification.create({
    toSub: USERS.owner.sub, fromSub: USERS.editor.sub, fromName: USERS.editor.name,
    type: 'invite_accepted', tripId: 'trip-1', tripTitle: 'Enchantments', status: 'accepted', ...overrides,
  })
}

let inviteId: string
let acceptedId: string
beforeEach(async () => {
  acceptedId = String((await note({ tripTitle: 'Older', createdAt: new Date('2026-01-01') }))._id)
  inviteId = String((await note({ type: 'trip_share_invite', status: 'pending', tripTitle: 'Newer' }))._id)
  await note({ toSub: USERS.viewer.sub, tripTitle: 'Not yours' })
})

describe('notifications', () => {
  it('lists only the caller’s notifications, newest first', async () => {
    const res = await as.owner.get('/api/notifications')
    expect(res.body.map((n: { tripTitle: string }) => n.tripTitle)).toEqual(['Newer', 'Older'])
  })

  it('read-all marks everything read except pending invites, and only for the caller', async () => {
    expect((await as.owner.patch('/api/notifications/read-all')).status).toBe(200)
    expect(await Notification.findById(acceptedId).lean()).toMatchObject({ read: true })
    expect(await Notification.findById(inviteId).lean()).toMatchObject({ read: false })
    expect(await Notification.findOne({ toSub: USERS.viewer.sub }).lean()).toMatchObject({ read: false })
  })

  it('dismisses the caller’s own notification but 404s someone else’s', async () => {
    expect((await as.viewer.delete(`/api/notifications/${acceptedId}`)).status).toBe(404)
    expect((await as.owner.delete(`/api/notifications/${acceptedId}`)).status).toBe(204)
    expect(await Notification.findById(acceptedId)).toBeNull()
  })

  it('400s a malformed id', async () => {
    expect((await as.owner.delete('/api/notifications/not-an-id')).status).toBe(400)
  })

  it('400s accepting something that isn’t a pending invite', async () => {
    expect((await as.owner.post(`/api/notifications/${acceptedId}/accept`)).status).toBe(400)
  })
})
