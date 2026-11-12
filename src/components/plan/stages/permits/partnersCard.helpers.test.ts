// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { combinePartners, confirmedPartners, pendingPartners } from './partnersCard.helpers'
import { makeTrip } from '../../../../test/factories'

const trip = makeTrip({
  ownerSub: 'owner', ownerName: 'Olive',
  sharedWith: [{ sub: 'ann', name: 'Ann', role: 'edit' }, { sub: 'cal', name: 'Cal' }],
  pendingInvites: [{ sub: 'ben', name: 'Ben', role: 'read' }],
})

describe('pendingPartners', () => {
  it('reads pending invites from the trip, so they survive a reload', () => {
    expect(pendingPartners(trip)).toEqual([{ sub: 'ben', name: 'Ben', role: 'read' }])
  })

  it('is empty when the trip has no pendingInvites (non-owners never get them)', () => {
    expect(pendingPartners(makeTrip({ pendingInvites: undefined }))).toEqual([])
  })
})

describe('combinePartners', () => {
  it('lists the owner and collaborators first, then pending invites flagged as pending', () => {
    expect(combinePartners(confirmedPartners(trip), pendingPartners(trip))).toEqual([
      { sub: 'owner', name: 'Olive', role: 'owner', pending: false },
      { sub: 'ann', name: 'Ann', role: 'edit', pending: false },
      { sub: 'cal', name: 'Cal', role: 'read', pending: false },
      { sub: 'ben', name: 'Ben', role: 'read', pending: true },
    ])
  })

  // The server only lets an explicit edit role write, so a role-less member is read-only;
  // a role-less invite is accepted as edit.
  it('reads a missing role as viewer for a member and editor for a pending invite', () => {
    expect(confirmedPartners(trip).find((p) => p.sub === 'cal')?.role).toBe('read')
    expect(pendingPartners(makeTrip({ pendingInvites: [{ sub: 'ben', name: 'Ben' }] }))[0].role).toBe('edit')
  })
})
