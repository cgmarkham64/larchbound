import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { daysToMs, readCachedTTL, writeCachedTTL } from './localCache'

const TTL = daysToMs(1)

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ now: new Date('2026-08-01T12:00:00Z') })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('localCache', () => {
  it('converts days to milliseconds', () => {
    expect(daysToMs(2)).toBe(172_800_000)
  })

  it('reads back what it wrote within the TTL', () => {
    writeCachedTTL('k', { name: 'Colchuck' })
    vi.advanceTimersByTime(TTL)
    expect(readCachedTTL('k', TTL)).toEqual({ name: 'Colchuck' })
  })

  it('expires and removes an entry past the TTL', () => {
    writeCachedTTL('k', 'v')
    vi.advanceTimersByTime(TTL + 1)
    expect(readCachedTTL('k', TTL)).toBeNull()
    expect(localStorage.getItem('k')).toBeNull()
  })

  it('misses on an unknown key or corrupt entry', () => {
    expect(readCachedTTL('missing', TTL)).toBeNull()
    localStorage.setItem('bad', '{not json')
    expect(readCachedTTL('bad', TTL)).toBeNull()
  })

  it('never throws when storage is full or blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError') })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError') })
    expect(() => writeCachedTTL('k', 'v')).not.toThrow()
    expect(readCachedTTL('k', TTL)).toBeNull()
  })
})
