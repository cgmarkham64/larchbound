import { afterEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { createApp } from '../../src/app'
import { authed, setupTestDb } from '../helpers'

setupTestDb()
afterEach(() => vi.unstubAllEnvs())

const app = createApp()
const signup = { name: 'Ada Hiker', email: 'Ada@Example.com', password: 'larch-test-1234' }

const register = (body: Record<string, unknown> = signup) => request(app).post('/api/auth/register').send(body)

describe('local auth', () => {
  it('registers, logs in with any email case, and reads /me with the token', async () => {
    const created = await register()
    expect(created.status).toBe(201)
    expect(created.body.user).toMatchObject({ name: 'Ada Hiker', email: 'ada@example.com', avatarUrl: null })

    const login = await request(app).post('/api/auth/login').send({ email: 'ADA@example.com', password: signup.password })
    expect(login.status).toBe(200)
    expect(login.body.user.id).toBe(created.body.user.id)

    const me = await authed(app, login.body.token).get('/api/auth/me')
    expect(me.status).toBe(200)
    expect(me.body.user).toMatchObject({ id: created.body.user.id, email: 'ada@example.com' })
    expect(me.body.user.preferences).toBeDefined()
  })

  it('409s a duplicate email, whatever its case', async () => {
    await register()
    const dup = await register({ ...signup, email: 'ada@EXAMPLE.com' })
    expect(dup.status).toBe(409)
  })

  it.each([
    ['a missing name', { email: signup.email, password: signup.password }],
    ['a short password', { ...signup, password: 'short' }],
    ['a non-string email', { ...signup, email: 123 }],
    ['a non-string password', { ...signup, password: 12345678 }],
  ])('400s %s', async (_case, body) => {
    expect((await register(body)).status).toBe(400)
  })

  it.each([
    ['an operator object as the email', { email: { $gt: '' }, password: signup.password }],
    ['a non-string password', { email: signup.email, password: { $gt: '' } }],
    ['an empty body', {}],
  ])('401s login with %s rather than erroring', async (_case, body) => {
    await register()
    expect((await request(app).post('/api/auth/login').send(body)).status).toBe(401)
  })

  it('401s a wrong password and an unknown email with the same message', async () => {
    await register()
    const wrong = await request(app).post('/api/auth/login').send({ email: signup.email, password: 'not-the-password' })
    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@x.io', password: signup.password })
    expect(wrong.status).toBe(401)
    expect(unknown.status).toBe(401)
    expect(wrong.body).toEqual(unknown.body)
  })

  it('403s registration once the beta cap is reached, but not for an exempt email', async () => {
    vi.stubEnv('MAX_BETA_USERS', '1')
    vi.stubEnv('BETA_CAP_EXEMPT_EMAILS', 'me@larchbound.test')
    await register()
    expect((await request(app).get('/api/auth/registration-status')).body).toEqual({ open: false, remaining: 0 })
    expect((await register({ ...signup, email: 'late@x.io' })).status).toBe(403)
    expect((await register({ ...signup, email: 'me@larchbound.test' })).status).toBe(201)
  })

  it('401s /me without a token', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401)
  })
})
