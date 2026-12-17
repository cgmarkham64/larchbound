import { describe, expect, it } from 'vitest'
import express from 'express'
import mongoose from 'mongoose'
import request from 'supertest'
import { asyncRoute, clientErrorFor, HttpError, requireOwner } from '../../src/utils/routeHelpers'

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

describe('clientErrorFor', () => {
  const Thing = mongoose.model('ClientErrorThing', new mongoose.Schema({ when: { type: Date, required: true } }))

  it('passes an HttpError through', () => {
    const err = new HttpError(418, 'teapot')
    expect(clientErrorFor(err)).toBe(err)
  })

  it('maps a cast error to 400 naming the path', () => {
    const err = new mongoose.Error.CastError('ObjectId', 'bad', '_id')
    expect(clientErrorFor(err)).toMatchObject({ status: 400, message: 'Invalid _id' })
  })

  it('maps a validation error to 400 naming the fields', async () => {
    const err: unknown = await new Thing({ when: 'not-a-date' }).validate().catch((e: unknown) => e)
    expect(clientErrorFor(err)).toMatchObject({ status: 400, message: 'Invalid when' })
  })

  it('maps a duplicate-key error to 409', () => {
    const err = new mongoose.mongo.MongoServerError({ message: 'E11000 duplicate key', code: 11000 })
    expect(clientErrorFor(err)).toMatchObject({ status: 409 })
  })

  it.each([
    ['a plain Error', new Error('db exploded')],
    ['another Mongo server error', new mongoose.mongo.MongoServerError({ message: 'not primary', code: 10107 })],
  ])('leaves %s as a server error', (_case, err) => {
    expect(clientErrorFor(err)).toBeNull()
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
