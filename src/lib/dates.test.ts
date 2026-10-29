// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { localIsoDate } from './dates'

// Node re-reads process.env.TZ on change, so a stubbed zone applies to the next Date call.
afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

describe('localIsoDate', () => {
  it("is still today on a US evening, when it's already tomorrow in UTC", () => {
    vi.stubEnv('TZ', 'America/Los_Angeles')
    vi.useFakeTimers({ now: new Date('2026-10-29T06:30:00Z') }) // 11:30 PM Oct 28 PDT
    expect(localIsoDate()).toBe('2026-10-28')
  })

  it("keeps local midnight on its own day east of UTC, where it's yesterday in UTC", () => {
    vi.stubEnv('TZ', 'Europe/Berlin')
    expect(localIsoDate(new Date(2026, 4, 25))).toBe('2026-05-25')
  })

  it('zero-pads month and day', () => {
    expect(localIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})
