// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { deriveAccess } from './tripAccess'
import type { Trip } from '../types'

const OWNER = 'owner-sub'
const EDITOR = 'editor-sub'
const VIEWER = 'viewer-sub'
const STRANGER = 'stranger-sub'

const trip: Pick<Trip, 'ownerSub' | 'sharedWith'> = {
  ownerSub: OWNER,
  sharedWith: [
    { sub: EDITOR, name: 'Ed', role: 'edit' },
    { sub: VIEWER, name: 'Vi', role: 'read' },
  ],
}

describe('deriveAccess', () => {
  it.each([
    ['owner', OWNER, { isOwner: true, canEdit: true }],
    ['edit collaborator', EDITOR, { isOwner: false, canEdit: true }],
    ['read collaborator', VIEWER, { isOwner: false, canEdit: false }],
    ['stranger', STRANGER, { isOwner: false, canEdit: false }],
    ['signed-out user', undefined, { isOwner: false, canEdit: false }],
  ])('%s', (_label, userId, expected) => {
    expect(deriveAccess(trip, userId)).toEqual(expected)
  })

  // The server sends legacy string entries as `edit`, so a missing role only
  // reaches the client for an entry stored without one — read-only on both sides.
  it('treats a collaborator without a role as read-only', () => {
    const noRole = { ownerSub: OWNER, sharedWith: [{ sub: EDITOR, name: 'Ed' }] }
    expect(deriveAccess(noRole, EDITOR)).toEqual({ isOwner: false, canEdit: false })
  })

  it('handles a trip with no sharedWith', () => {
    expect(deriveAccess({ ownerSub: OWNER }, EDITOR)).toEqual({ isOwner: false, canEdit: false })
  })

  it('never makes a signed-out user the owner of a trip with no owner', () => {
    expect(deriveAccess({ ownerSub: undefined, sharedWith: [] }, undefined)).toEqual({ isOwner: false, canEdit: false })
  })
})
