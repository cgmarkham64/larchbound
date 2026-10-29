import { describe, expect, it } from 'vitest'
import express from 'express'
import request from 'supertest'
import { asyncRoute, HttpError, requireOwner } from '../../src/utils/routeHelpers'

// A one-route app that records res.err once the response finishes.
function appFor(handler: Parameters<typeof asyncRoute>[0]) {
  const seen: { err?: Error } = {}
  const app = express()
  app.use((_req, res, next) => {
    res.on('finish', () => { seen.err = res.err })
    next()
  })
  app.get('/', asyncRoute(handler))
  return { app, seen }
}

describe('asyncRoute', () => {
  it('passes a successful response through', async () => {
    const { app, seen } = appFor(async (_req, res) => res.status(201).json({ ok: true }))
    const res = await request(app).get('/')
    expect(res.status).toBe(201)
    expect(res.body).toEqual({ ok: true })
    expect(seen.err).toBeUndefined()
  })

  it('maps an HttpError to its status and message without logging it as a failure', async () => {
    const { app, seen } = appFor(async () => { throw new HttpError(409, 'Email taken') })
    const res = await request(app).get('/')
    expect(res.status).toBe(409)
    expect(res.body).toEqual({ error: 'Email taken' })
    expect(seen.err).toBeUndefined()
  })

  it('hides other errors behind a 500 and hands them to the request log', async () => {
    const { app, seen } = appFor(async () => { throw new Error('db exploded') })
    const res = await request(app).get('/')
    expect(res.status).toBe(500)
    expect(res.body).toEqual({ error: 'Internal server error' })
    expect(seen.err?.message).toBe('db exploded')
  })

  it('wraps a thrown non-Error so the log still gets an Error', async () => {
    const { app, seen } = appFor(async () => { throw 'plain string' })
    expect((await request(app).get('/')).status).toBe(500)
    expect(seen.err).toBeInstanceOf(Error)
    expect(seen.err?.message).toBe('plain string')
  })
})

describe('requireOwner', () => {
  it('allows the owner', () => {
    expect(() => requireOwner('owner', 'owner')).not.toThrow()
  })

  it('403s anyone else', () => {
    expect(() => requireOwner('owner', 'other')).toThrow(expect.objectContaining({ status: 403 }))
  })
})
