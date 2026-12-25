import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app'
import { setupTestDb } from '../helpers'
import { clientsFor, seedProfiles } from '../fixtures'

setupTestDb()

const app = createApp()
const as = clientsFor(app)
const url = '/api/auth/me/contacts'
const contact = (id: string, extra = {}) => ({ id, name: `Person ${id}`, phone: '+1 (415) 555-0142 x12', expectsCheckIn: false, ...extra })

beforeEach(async () => { await seedProfiles() })

describe('usual emergency contacts', () => {
  it('start empty, save, and are private to each person', async () => {
    expect((await as.owner.get(url)).body).toEqual({ contacts: [] })
    const saved = await as.owner.put(url).send({ contacts: [contact('mom', { relationship: 'Mom', expectsCheckIn: true })] })
    expect(saved.body).toEqual({ contacts: [contact('mom', { relationship: 'Mom', expectsCheckIn: true })] })
    expect((await as.owner.get(url)).body.contacts).toHaveLength(1)
    expect((await as.editor.get(url)).body).toEqual({ contacts: [] })
  })

  it('are never part of the profile', async () => {
    await as.owner.put(url).send({ contacts: [contact('mom')] })
    expect(JSON.stringify((await as.owner.get('/api/auth/me')).body)).not.toContain('Person mom')
  })

  it("survive a preferences save, which replaces the whole preferences object", async () => {
    await as.owner.put(url).send({ contacts: [contact('mom')] })
    const prefs = (await as.owner.get('/api/auth/me')).body.user.preferences
    await as.owner.put('/api/auth/me/preferences').send({ preferences: prefs })
    expect((await as.owner.get(url)).body.contacts).toHaveLength(1)
  })

  it('400 a bad list', async () => {
    for (const contacts of [undefined, [contact('a', { phone: '---' })], [contact('a', { phone: '555-01' })], [contact('a', { phone: 'tee 555 0100' })], [contact('a', { expectsCheckIn: 'yes' })], [contact('a'), contact('a')]]) {
      expect((await as.owner.put(url).send({ contacts })).status).toBe(400)
    }
  })
})
