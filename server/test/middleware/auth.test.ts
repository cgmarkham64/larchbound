import { describe, expect, it } from 'vitest'
import express from 'express'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import { optionalAuth, requireAuth } from '../../src/middleware/auth'
import { tokenFor } from '../helpers'

const user = { sub: 'sub-1', name: 'Test Owner', email: 'owner@larchbound.test' }
const validToken = tokenFor(user.sub, user.name, user.email)

function appWith(middleware: express.RequestHandler) {
  const app = express()
  app.get('/', middleware, (req, res) => res.json({ user: req.user ?? null }))
  return app
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` })

// Every way a caller can fail to authenticate, with the status requireAuth gives it.
const badAuth: Array<[string, Record<string, string>, string]> = [
  ['no header', {}, 'Unauthorized'],
  ['a non-Bearer scheme', { Authorization: `Basic ${validToken}` }, 'Unauthorized'],
  ['a garbage token', bearer('not.a.jwt'), 'Invalid or expired token'],
  ['an expired token', bearer(tokenFor(user.sub, user.name, user.email, { expiresIn: -10 })), 'Invalid or expired token'],
  ['the wrong secret', bearer(jwt.sign(user, 'other-secret')), 'Invalid or expired token'],
  ['an unsigned (alg none) token', bearer(jwt.sign(user, null, { algorithm: 'none' })), 'Invalid or expired token'],
  ['a missing email claim', bearer(jwt.sign({ sub: user.sub, name: user.name }, process.env.JWT_SECRET ?? '')), 'Invalid or expired token'],
  ['an empty sub claim', bearer(tokenFor('', user.name, user.email)), 'Invalid or expired token'],
]

describe('requireAuth', () => {
  it('attaches sub, email and name from a valid local token', async () => {
    const res = await request(appWith(requireAuth)).get('/').set(bearer(validToken))
    expect(res.status).toBe(200)
    expect(res.body.user).toEqual(user)
  })

  it.each(badAuth)('401s with %s', async (_case, headers, error) => {
    const res = await request(appWith(requireAuth)).get('/').set(headers)
    expect(res.status).toBe(401)
    expect(res.body).toEqual({ error })
  })
})

describe('optionalAuth', () => {
  it('attaches the user from a valid token', async () => {
    const res = await request(appWith(optionalAuth)).get('/').set(bearer(validToken))
    expect(res.body.user).toEqual(user)
  })

  it.each(badAuth)('treats %s as anonymous instead of rejecting', async (_case, headers) => {
    const res = await request(appWith(optionalAuth)).get('/').set(headers)
    expect(res.status).toBe(200)
    expect(res.body.user).toBeNull()
  })
})
