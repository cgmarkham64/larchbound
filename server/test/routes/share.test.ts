import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app'
import { Notification } from '../../src/models/Notification'
import { setupTestDb } from '../helpers'
import { clientsFor, seedProfiles, seedSharedTrip, USERS } from '../fixtures'

setupTestDb()

const app = createApp()
const as = clientsFor(app)
const newcomer = USERS.stranger

let tripId: string
beforeEach(async () => {
  await seedProfiles()
  tripId = await seedSharedTrip()
})

const invite = (role = 'read') => as.owner.post(`/api/trips/${tripId}/share`).send({ sub: newcomer.sub, role })
const pendingInvite = () => Notification.findOne({ toSub: newcomer.sub, type: 'trip_share_invite' }).lean()
// Read through the API (populated { sub, name, role }) rather than casting the Mixed field.
const partySubs = async () =>
  (await as.owner.get(`/api/trips/${tripId}`)).body.sharedWith.map(({ sub, role }: { sub: string; role: string }) => ({ sub, role }))

describe('inviting', () => {
  it('creates one pending invite however often the owner sends it, without adding to the party', async () => {
    expect((await invite()).body).toEqual({ ok: true, name: newcomer.name })
    await invite()
    expect(await Notification.countDocuments({ toSub: newcomer.sub })).toBe(1)
    expect(await pendingInvite()).toMatchObject({ status: 'pending', role: 'read', fromName: USERS.owner.name })
    expect(await partySubs()).toHaveLength(2)
  })

  it('defaults an invite with no role to edit, and the invitee joins as an editor', async () => {
    await as.owner.post(`/api/trips/${tripId}/share`).send({ sub: newcomer.sub })
    const pending = await pendingInvite()
    expect(pending?.role).toBe('edit')
    await as.stranger.post(`/api/notifications/${String(pending?._id)}/accept`)
    expect(await partySubs()).toContainEqual({ sub: newcomer.sub, role: 'edit' })
  })

  it('shows the invite to the owner as pending', async () => {
    await invite()
    expect((await as.owner.get(`/api/trips/${tripId}`)).body.pendingInvites).toEqual([
      { sub: newcomer.sub, name: newcomer.name, role: 'read' },
    ])
  })

  it('does not re-invite an existing collaborator', async () => {
    const res = await as.owner.post(`/api/trips/${tripId}/share`).send({ sub: USERS.editor.sub })
    expect(res.status).toBe(200)
    expect(await Notification.countDocuments()).toBe(0)
  })

  it.each([
    ['a missing sub', {}, 400],
    ['a bad role', { sub: newcomer.sub, role: 'admin' }, 400],
    ['the owner themselves', { sub: USERS.owner.sub }, 400],
    ['an unknown user', { sub: 'ghost' }, 404],
    // Regression: an object reached UserProfile.findOne as a query operator.
    ['an operator object as the sub', { sub: { $ne: null } }, 400],
  ])('rejects %s', async (_case, body, status) => {
    expect((await as.owner.post(`/api/trips/${tripId}/share`).send(body)).status).toBe(status)
  })

  it('403s a collaborator inviting someone', async () => {
    expect((await as.editor.post(`/api/trips/${tripId}/share`).send({ sub: newcomer.sub })).status).toBe(403)
  })
})

describe('answering an invite', () => {
  let noteId: string
  beforeEach(async () => {
    await invite()
    noteId = String((await pendingInvite())?._id)
  })

  it('accepting joins the party with the invited role and tells the owner', async () => {
    const invitee = as.stranger
    expect((await invitee.post(`/api/notifications/${noteId}/accept`)).status).toBe(200)
    expect(await partySubs()).toContainEqual({ sub: newcomer.sub, role: 'read' })
    expect(await pendingInvite()).toMatchObject({ status: 'accepted', read: true })
    expect(await Notification.findOne({ toSub: USERS.owner.sub }).lean()).toMatchObject({ type: 'invite_accepted', fromSub: newcomer.sub })
    expect((await invitee.get(`/api/trips/${tripId}`)).status).toBe(200)
    expect((await invitee.put(`/api/trips/${tripId}`).send({ title: 'x' })).status).toBe(403)
  })

  it('declining leaves the party alone and tells the owner', async () => {
    expect((await as.stranger.post(`/api/notifications/${noteId}/decline`)).status).toBe(200)
    expect(await partySubs()).toHaveLength(2)
    expect(await Notification.findOne({ toSub: USERS.owner.sub }).lean()).toMatchObject({ type: 'invite_declined' })
  })

  it('an invite can only be answered once, and only by its recipient', async () => {
    expect((await as.editor.post(`/api/notifications/${noteId}/accept`)).status).toBe(404)
    await as.stranger.post(`/api/notifications/${noteId}/accept`)
    expect((await as.stranger.post(`/api/notifications/${noteId}/accept`)).status).toBe(400)
    expect((await as.stranger.post(`/api/notifications/${noteId}/decline`)).status).toBe(400)
  })

  it('removing the invitee cancels the pending invite so it can’t be accepted later', async () => {
    expect((await as.owner.delete(`/api/trips/${tripId}/share/${newcomer.sub}`)).status).toBe(204)
    expect(await pendingInvite()).toBeNull()
    expect((await as.stranger.post(`/api/notifications/${noteId}/accept`)).status).toBe(404)
  })
})

describe('leaving and removal', () => {
  it('a collaborator can leave; the owner and strangers can’t', async () => {
    expect((await as.editor.delete(`/api/trips/${tripId}/leave`)).status).toBe(204)
    expect(await partySubs()).toEqual([{ sub: USERS.viewer.sub, role: 'read' }])
    expect((await as.owner.delete(`/api/trips/${tripId}/leave`)).status).toBe(400)
    expect((await as.stranger.delete(`/api/trips/${tripId}/leave`)).status).toBe(400)
  })

  it('only the owner can remove a collaborator', async () => {
    expect((await as.editor.delete(`/api/trips/${tripId}/share/${USERS.viewer.sub}`)).status).toBe(403)
    expect((await as.owner.delete(`/api/trips/${tripId}/share/${USERS.viewer.sub}`)).status).toBe(204)
    expect((await as.viewer.get(`/api/trips/${tripId}`)).status).toBe(403)
  })
})
