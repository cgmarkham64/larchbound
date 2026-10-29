import { afterEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import type { Logger } from 'pino'
import { createApp } from '../../src/app'
import { logger } from '../../src/utils/logger'
import { authed, tokenFor } from '../helpers'
import { USERS } from '../fixtures'

const app = createApp()
const report = { kind: 'render', message: 'boom', url: '/plan' }
const { owner } = USERS

// pino-http gives each request a child of the app logger as req.log; spy on
// the children it creates to see which level a report was logged at.
function spyOnRequestLogs() {
  const levels: Array<{ level: 'warn' | 'error'; obj: unknown }> = []
  const realChild = logger.child.bind(logger)
  vi.spyOn(logger, 'child').mockImplementation((...args: Parameters<Logger['child']>) => {
    const child = realChild(...args)
    for (const level of ['warn', 'error'] as const) {
      vi.spyOn(child, level).mockImplementation((obj: unknown) => { levels.push({ level, obj }) })
    }
    return child
  })
  return levels
}

describe('POST /api/client-errors', () => {
  afterEach(() => vi.restoreAllMocks())

  it('logs an anonymous report at warn, tagged as a client error', async () => {
    const logs = spyOnRequestLogs()
    expect((await request(app).post('/api/client-errors').send(report)).status).toBe(204)
    expect(logs).toHaveLength(1)
    expect(logs[0]).toMatchObject({ level: 'warn', obj: { source: 'client', report } })
  })

  it('logs a signed-in report at error with the caller’s sub', async () => {
    const logs = spyOnRequestLogs()
    const res = await authed(app, tokenFor(owner.sub, owner.name, owner.email)).post('/api/client-errors').send(report)
    expect(res.status).toBe(204)
    expect(logs).toHaveLength(1)
    expect(logs[0]).toMatchObject({ level: 'error', obj: { source: 'client', userSub: owner.sub } })
  })

  it('400s a malformed report', async () => {
    expect((await request(app).post('/api/client-errors').send({ kind: 'nope' })).status).toBe(400)
  })

  it('413s a body over the 16 KB cap', async () => {
    const res = await request(app).post('/api/client-errors').send({ ...report, stack: 'x'.repeat(17 * 1024) })
    expect(res.status).toBe(413)
  })
})
