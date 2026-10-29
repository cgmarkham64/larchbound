import { afterEach, describe, expect, it, vi } from 'vitest'
import { LocalUser } from '../../src/models/LocalUser'
import {
  capExemptEmails, DEFAULT_MAX_BETA_USERS, getRegistrationStatus, maxBetaUsers, requireRegistrationOpen,
} from '../../src/services/betaCapService'
import { setupTestDb } from '../helpers'

setupTestDb()
afterEach(() => vi.unstubAllEnvs())

function addUsers(...emails: string[]) {
  return LocalUser.insertMany(emails.map((email, i) => ({ sub: `sub-${i}`, email, name: email, passwordHash: 'x' })))
}

describe('maxBetaUsers', () => {
  it.each([
    ['unset', undefined, DEFAULT_MAX_BETA_USERS],
    ['a positive integer', '5', 5],
    ['zero', '0', DEFAULT_MAX_BETA_USERS],
    ['negative', '-3', DEFAULT_MAX_BETA_USERS],
    ['fractional', '2.5', DEFAULT_MAX_BETA_USERS],
    ['not a number', 'lots', DEFAULT_MAX_BETA_USERS],
  ])('%s → %d', (_case, value, expected) => {
    vi.stubEnv('MAX_BETA_USERS', value)
    expect(maxBetaUsers()).toBe(expected)
  })
})

describe('capExemptEmails', () => {
  it('splits, trims, lowercases and drops empties', () => {
    vi.stubEnv('BETA_CAP_EXEMPT_EMAILS', ' Me@Example.com, ,friend@x.io,')
    expect(capExemptEmails()).toEqual(['me@example.com', 'friend@x.io'])
  })

  it('is empty when unset', () => {
    vi.stubEnv('BETA_CAP_EXEMPT_EMAILS', undefined)
    expect(capExemptEmails()).toEqual([])
  })
})

describe('registration cap', () => {
  it('reports the spots left, not counting exempt users', async () => {
    vi.stubEnv('MAX_BETA_USERS', '3')
    vi.stubEnv('BETA_CAP_EXEMPT_EMAILS', 'me@example.com')
    await addUsers('me@example.com', 'a@x.io')
    expect(await getRegistrationStatus()).toEqual({ open: true, remaining: 2 })
  })

  it('closes at the cap and never reports negative spots', async () => {
    vi.stubEnv('MAX_BETA_USERS', '1')
    await addUsers('a@x.io', 'b@x.io')
    expect(await getRegistrationStatus()).toEqual({ open: false, remaining: 0 })
    await expect(requireRegistrationOpen('c@x.io')).rejects.toMatchObject({ status: 403 })
  })

  it('lets an exempt email register when full, whatever its case', async () => {
    vi.stubEnv('MAX_BETA_USERS', '1')
    vi.stubEnv('BETA_CAP_EXEMPT_EMAILS', 'me@example.com')
    await addUsers('a@x.io')
    await expect(requireRegistrationOpen('Me@Example.com')).resolves.toBeUndefined()
  })
})
