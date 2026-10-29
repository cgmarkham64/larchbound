import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app'
import { Migration } from '../../src/models/Migration'
import { Trip } from '../../src/models/Trip'
import { migrateLegacySharedWith } from '../../src/services/tripService'
import { setupTestDb } from '../helpers'
import { clientsFor, seedProfiles, seedSharedTrip, tripBody, USERS } from '../fixtures'

setupTestDb()

const app = createApp()
const as = clientsFor(app)
const { owner, editor, viewer } = USERS

// Trips shared before roles existed store each collaborator as a bare sub
// string; normalizeShared() treats those as editors.
let tripId: string
beforeEach(async () => {
  await seedProfiles()
  tripId = await seedSharedTrip({ sharedWith: [editor.sub, { sub: viewer.sub, role: 'read' }] })
})

const storedParty = async () => (await Trip.collection.findOne({ title: tripBody.title }))?.sharedWith

describe('legacy bare-sub collaborators', () => {
  it('see the trip in their list', async () => {
    expect((await as.editor.get('/api/trips')).body.map((t: { _id: string }) => t._id)).toEqual([tripId])
  })

  // Regression: `$pull: { sharedWith: { sub } }` missed the bare form, so the
  // member got a 204 but kept edit access.
  it('lose access when they leave', async () => {
    expect((await as.editor.delete(`/api/trips/${tripId}/leave`)).status).toBe(204)
    expect(await storedParty()).toEqual([{ sub: viewer.sub, role: 'read' }])
    expect((await as.editor.get(`/api/trips/${tripId}`)).status).toBe(403)
  })

  it('lose access when the owner removes them', async () => {
    expect((await as.owner.delete(`/api/trips/${tripId}/share/${editor.sub}`)).status).toBe(204)
    expect((await as.editor.put(`/api/trips/${tripId}`).send({ title: 'Still in?' })).status).toBe(403)
  })

  it('removing one member never touches another, whatever the sub looks like', async () => {
    await as.owner.delete(`/api/trips/${tripId}/share/${encodeURIComponent('$ownerSub')}`)
    expect(await storedParty()).toEqual([editor.sub, { sub: viewer.sub, role: 'read' }])
  })
})

describe('migrateLegacySharedWith', () => {
  it('rewrites bare subs as editors, leaves role entries alone, and marks itself done', async () => {
    expect(await migrateLegacySharedWith()).toBe(1)
    expect(await storedParty()).toEqual([{ sub: editor.sub, role: 'edit' }, { sub: viewer.sub, role: 'read' }])
    expect(await Migration.exists({ _id: 'legacy-shared-with-to-entries' })).toBeTruthy()
  })

  it('is a no-op on the second run', async () => {
    await migrateLegacySharedWith()
    await Trip.collection.insertOne({ ...tripBody, title: 'Later', ownerSub: owner.sub, sharedWith: [viewer.sub] })
    expect(await migrateLegacySharedWith()).toBe(0)
    expect((await Trip.collection.findOne({ title: 'Later' }))?.sharedWith).toEqual([viewer.sub])
  })
})
