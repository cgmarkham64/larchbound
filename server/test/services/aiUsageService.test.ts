import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AiUsage, GLOBAL_USAGE_SUB } from '../../src/models/AiUsage'
import {
  getAiUsageSummary, globalMonthlyLimit, PER_USER_MONTHLY_LIMIT, withAiQuota,
} from '../../src/services/aiUsageService'
import { setupTestDb } from '../helpers'

setupTestDb()
// vitest.config.mts turns AI off for every other test.
beforeEach(() => vi.stubEnv('AI_FEATURES_ENABLED', 'true'))
afterEach(() => vi.unstubAllEnvs())

const SUB = 'hiker-sub'
const TRIP_ID = 'trip-1'

function aiCall() {
  return vi.fn().mockResolvedValue('answer')
}

async function used(sub = SUB) {
  return (await getAiUsageSummary(sub)).used
}

async function seedUsage(sub: string, count: number) {
  await AiUsage.create({ sub, yearMonth: new Date().toISOString().slice(0, 7), count })
}

describe('withAiQuota', () => {
  it('charges a successful call to the user and the global row', async () => {
    await expect(withAiQuota(SUB, TRIP_ID, aiCall())).resolves.toBe('answer')

    expect(await getAiUsageSummary(SUB)).toMatchObject({ used: 1, limit: PER_USER_MONTHLY_LIMIT, remaining: PER_USER_MONTHLY_LIMIT - 1 })
    expect(await used(GLOBAL_USAGE_SUB)).toBe(1)
    expect(await AiUsage.findOne({ sub: SUB }).lean()).toMatchObject({ tripId: TRIP_ID })
  })

  it('refunds a call that throws, and rethrows', async () => {
    const failing = vi.fn().mockRejectedValue(new Error('model overloaded'))

    await expect(withAiQuota(SUB, TRIP_ID, failing)).rejects.toThrow('model overloaded')

    expect(await used()).toBe(0)
    expect(await used(GLOBAL_USAGE_SUB)).toBe(0)
  })

  it('is a 429 once the user has used their month, without calling the model', async () => {
    await seedUsage(SUB, PER_USER_MONTHLY_LIMIT)
    const run = aiCall()

    await expect(withAiQuota(SUB, TRIP_ID, run)).rejects.toMatchObject({ status: 429 })

    expect(run).not.toHaveBeenCalled()
    expect(await used()).toBe(PER_USER_MONTHLY_LIMIT)
    expect(await getAiUsageSummary(SUB)).toMatchObject({ remaining: 0 })
  })

  it('is a 429 when the shared quota is used up, and gives the user their slot back', async () => {
    await seedUsage(GLOBAL_USAGE_SUB, globalMonthlyLimit())
    const run = aiCall()

    await expect(withAiQuota(SUB, TRIP_ID, run)).rejects.toMatchObject({ status: 429, message: expect.stringMatching(/shared AI quota/) })

    expect(run).not.toHaveBeenCalled()
    expect(await used()).toBe(0)
  })

  it('never lets concurrent calls past the limit', async () => {
    const extra = 5
    const results = await Promise.allSettled(
      Array.from({ length: PER_USER_MONTHLY_LIMIT + extra }, () => withAiQuota(SUB, undefined, aiCall())),
    )

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(PER_USER_MONTHLY_LIMIT)
    expect(await used()).toBe(PER_USER_MONTHLY_LIMIT)
    expect(await used(GLOBAL_USAGE_SUB)).toBe(PER_USER_MONTHLY_LIMIT)
  })

  it('is a 503 with AI features off, without charging', async () => {
    vi.stubEnv('AI_FEATURES_ENABLED', 'false')
    const run = aiCall()

    await expect(withAiQuota(SUB, TRIP_ID, run)).rejects.toMatchObject({ status: 503 })

    expect(run).not.toHaveBeenCalled()
    expect(await used()).toBe(0)
  })
})

describe('globalMonthlyLimit', () => {
  it('gives every beta seat, exempt ones included, a full allowance', () => {
    vi.stubEnv('MAX_BETA_USERS', '10')
    vi.stubEnv('BETA_CAP_EXEMPT_EMAILS', 'a@example.com, b@example.com')
    expect(globalMonthlyLimit()).toBe(12 * PER_USER_MONTHLY_LIMIT)
  })
})
