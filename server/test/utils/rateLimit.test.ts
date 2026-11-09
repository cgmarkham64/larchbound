import { afterEach, describe, expect, it, vi } from 'vitest'
import express from 'express'
import request from 'supertest'
import { createRateLimiter, warnIfRateLimitFlagIgnored } from '../../src/utils/rateLimit'
import { logger } from '../../src/utils/logger'

function limitedApp() {
  const app = express()
  app.get('/', createRateLimiter({ windowMinutes: 1, max: 2, message: 'Slow down' }), (_req, res) => {
    res.json({ ok: true })
  })
  return app
}

async function statuses(app: express.Express, count: number) {
  const results: number[] = []
  for (let i = 0; i < count; i++) results.push((await request(app).get('/')).status)
  return results
}

describe('createRateLimiter', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('429s with the JSON message once the cap is reached', async () => {
    vi.stubEnv('RATE_LIMITS_DISABLED', '')
    const app = limitedApp()
    expect(await statuses(app, 2)).toEqual([200, 200])
    const res = await request(app).get('/')
    expect(res.status).toBe(429)
    expect(res.body).toEqual({ error: 'Slow down' })
  })

  it('never limits when RATE_LIMITS_DISABLED is "true"', async () => {
    vi.stubEnv('RATE_LIMITS_DISABLED', 'true')
    expect(await statuses(limitedApp(), 4)).toEqual([200, 200, 200, 200])
  })

  it('only treats the exact string "true" as disabled', async () => {
    vi.stubEnv('RATE_LIMITS_DISABLED', '1')
    expect(await statuses(limitedApp(), 3)).toEqual([200, 200, 429])
  })

  // Regression: the flag used to be ignored only when NODE_ENV was "production",
  // which a `node dist/index.js` started outside the Docker image never sets.
  it.each([
    ['production', 'production'],
    ['development', 'development'],
    ['an unset NODE_ENV', ''],
  ])('ignores RATE_LIMITS_DISABLED in %s', async (_case, nodeEnv) => {
    vi.stubEnv('RATE_LIMITS_DISABLED', 'true')
    vi.stubEnv('NODE_ENV', nodeEnv)
    expect(await statuses(limitedApp(), 3)).toEqual([200, 200, 429])
  })
})

describe('warnIfRateLimitFlagIgnored', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it.each([
    ['the flag is set in production', 'true', 'production', 1],
    ['the flag is set with NODE_ENV unset', 'true', '', 1],
    ['the flag is set in a test run', 'true', 'test', 0],
    ['production has no flag', '', 'production', 0],
  ])('warns %s → %d', (_case, flag, nodeEnv, warnings) => {
    vi.stubEnv('RATE_LIMITS_DISABLED', flag)
    vi.stubEnv('NODE_ENV', nodeEnv)
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => undefined)
    warnIfRateLimitFlagIgnored()
    expect(warn).toHaveBeenCalledTimes(warnings)
  })
})
