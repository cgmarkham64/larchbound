import { afterEach, describe, expect, it, vi } from 'vitest'
import express from 'express'
import request from 'supertest'
import { requireOriginSecret } from '../../src/middleware/originVerify'

function app() {
  const a = express()
  a.use(requireOriginSecret)
  a.get('/', (_req, res) => res.json({ ok: true }))
  return a
}

describe('requireOriginSecret', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('is a no-op when ORIGIN_VERIFY_SECRET is unset', async () => {
    vi.stubEnv('ORIGIN_VERIFY_SECRET', '')
    expect((await request(app()).get('/')).status).toBe(200)
  })

  it('lets a request with the matching header through', async () => {
    vi.stubEnv('ORIGIN_VERIFY_SECRET', 's3cret')
    expect((await request(app()).get('/').set('X-Origin-Verify', 's3cret')).status).toBe(200)
  })

  it.each([['missing', {}], ['mismatched', { 'X-Origin-Verify': 'guess' }]])(
    '403s a %s header',
    async (_case, headers) => {
      vi.stubEnv('ORIGIN_VERIFY_SECRET', 's3cret')
      const res = await request(app()).get('/').set(headers)
      expect(res.status).toBe(403)
      expect(res.body).toEqual({ error: 'Forbidden' })
    },
  )
})
