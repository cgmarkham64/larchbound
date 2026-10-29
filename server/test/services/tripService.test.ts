import { describe, expect, it } from 'vitest'
import { canRead, canWrite, normalizeShared, partySizeFor } from '../../src/services/tripService'

const trip = {
  ownerSub: 'owner',
  sharedWith: [{ sub: 'editor', role: 'edit' }, { sub: 'viewer', role: 'read' }],
}

describe('normalizeShared', () => {
  it('upgrades legacy bare-sub entries to edit collaborators', () => {
    expect(normalizeShared(['legacy', { sub: 'viewer', role: 'read' }])).toEqual([
      { sub: 'legacy', role: 'edit' },
      { sub: 'viewer', role: 'read' },
    ])
  })
})

describe('partySizeFor', () => {
  it('counts the owner plus every collaborator', () => {
    expect(partySizeFor(trip)).toBe(3)
    expect(partySizeFor({ sharedWith: [] })).toBe(1)
  })
})

describe('trip access', () => {
  it.each([
    ['owner', true, true],
    ['editor', true, true],
    ['viewer', true, false],
    ['stranger', false, false],
  ])('%s → read %s, write %s', (sub, read, write) => {
    expect(canRead(trip, sub)).toBe(read)
    expect(canWrite(trip, sub)).toBe(write)
  })

  it('lets a legacy bare-sub collaborator write', () => {
    expect(canWrite({ ownerSub: 'owner', sharedWith: ['legacy'] }, 'legacy')).toBe(true)
  })
})
