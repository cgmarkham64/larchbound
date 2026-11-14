import { AiUsage, GLOBAL_USAGE_SUB } from '../models/AiUsage'
import { HttpError } from '../utils/routeHelpers'
import { maxBetaUsers, capExemptEmails } from './betaCapService'

export const PER_USER_MONTHLY_LIMIT = 20
// Admins' catalog checks share one pool of their own, so reviewing the catalog never spends
// anyone's personal allowance or the shared beta quota. A usage row keyed by this sentinel.
export const ADMIN_CHECK_MONTHLY_LIMIT = 100
export const ADMIN_CHECK_USAGE_SUB = '__admin_catalog_checks__'

const HTTP_TOO_MANY_REQUESTS = 429
const HTTP_SERVICE_UNAVAILABLE = 503
const YEAR_MONTH_LENGTH = 7 // 'YYYY-MM'.length
const MONGO_DUPLICATE_KEY = 11000

function currentYearMonth(): string {
  return new Date().toISOString().slice(0, YEAR_MONTH_LENGTH)
}

/** Throws a 503 while AI features are switched off (AI_FEATURES_ENABLED=false). */
function assertAiEnabled(): void {
  if (!aiFeaturesEnabled()) throw new HttpError(HTTP_SERVICE_UNAVAILABLE, 'AI features are temporarily unavailable.')
}

function aiFeaturesEnabled(): boolean {
  return process.env.AI_FEATURES_ENABLED !== 'false'
}

// Sized so every seat can use its full allowance: extra accounts held by one
// person only spend the allowance of the seats they occupy, never anyone else's.
export function globalMonthlyLimit(): number {
  return (maxBetaUsers() + capExemptEmails().length) * PER_USER_MONTHLY_LIMIT
}

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === MONGO_DUPLICATE_KEY
}

// Atomically claims one call against a usage row, or returns false if the row is
// at its limit. The `$lt` filter makes the check and increment a single operation,
// so concurrent requests can't all pass a stale read. When the row is full the
// upsert collides with the unique {sub, yearMonth} index; a non-upsert retry then
// decides (it also covers two first-of-month requests racing to create the row).
async function claimSlot(sub: string, yearMonth: string, limit: number, tripId?: string): Promise<boolean> {
  const filter = { sub, yearMonth, count: { $lt: limit } }
  const update = tripId === undefined
    ? { $inc: { count: 1 } }
    : { $inc: { count: 1 }, $set: { tripId } }
  try {
    await AiUsage.findOneAndUpdate(filter, update, { upsert: true })
    return true
  } catch (err) {
    if (!isDuplicateKeyError(err)) throw err
    return (await AiUsage.findOneAndUpdate(filter, update)) !== null
  }
}

async function releaseSlot(sub: string, yearMonth: string): Promise<void> {
  await AiUsage.updateOne({ sub, yearMonth }, { $inc: { count: -1 } })
}

async function reserveAiQuota(sub: string, yearMonth: string, tripId?: string): Promise<void> {
  assertAiEnabled()

  if (!(await claimSlot(sub, yearMonth, PER_USER_MONTHLY_LIMIT, tripId))) {
    throw new HttpError(
      HTTP_TOO_MANY_REQUESTS,
      `You've used all ${PER_USER_MONTHLY_LIMIT} AI calls for this month. Resets next month.`
    )
  }

  if (!(await claimSlot(GLOBAL_USAGE_SUB, yearMonth, globalMonthlyLimit()))) {
    await releaseSlot(sub, yearMonth)
    throw new HttpError(
      HTTP_TOO_MANY_REQUESTS,
      "LarchBound's shared AI quota for this month is used up — check back next month."
    )
  }
}

async function releaseAiQuota(sub: string, yearMonth: string): Promise<void> {
  await Promise.all([releaseSlot(sub, yearMonth), releaseSlot(GLOBAL_USAGE_SUB, yearMonth)])
}

/**
 * Runs an AI call against the caller's monthly quota. The slot is reserved before
 * `run` starts and refunded if it throws, so failed calls don't count. A call that
 * reached the model but returned unusable output should resolve (not throw) to stay
 * charged.
 */
/** Runs `run`, handing the reserved slot back with `release` if it throws. */
async function chargedRun<T>(run: () => Promise<T>, release: () => Promise<void>): Promise<T> {
  try {
    return await run()
  } catch (err) {
    await release()
    throw err
  }
}

export async function withAiQuota<T>(sub: string, tripId: string | undefined, run: () => Promise<T>): Promise<T> {
  const yearMonth = currentYearMonth()
  await reserveAiQuota(sub, yearMonth, tripId)
  return chargedRun(run, () => releaseAiQuota(sub, yearMonth))
}

/** Like withAiQuota, but charged to the admins' own catalog-check pool. */
export async function withAdminCheckQuota<T>(run: () => Promise<T>): Promise<T> {
  assertAiEnabled()
  const yearMonth = currentYearMonth()
  if (!(await claimSlot(ADMIN_CHECK_USAGE_SUB, yearMonth, ADMIN_CHECK_MONTHLY_LIMIT))) {
    throw new HttpError(HTTP_TOO_MANY_REQUESTS, `Admins have used all ${ADMIN_CHECK_MONTHLY_LIMIT} catalog checks for this month. Resets next month.`)
  }
  return chargedRun(run, () => releaseSlot(ADMIN_CHECK_USAGE_SUB, yearMonth))
}

export interface AiUsageSummary {
  used: number
  limit: number
  remaining: number
  yearMonth: string
}

export async function getAiUsageSummary(sub: string): Promise<AiUsageSummary> {
  const yearMonth = currentYearMonth()
  const doc = await AiUsage.findOne({ sub, yearMonth }).lean()
  const used = doc?.count ?? 0
  return {
    used,
    limit: PER_USER_MONTHLY_LIMIT,
    remaining: Math.max(0, PER_USER_MONTHLY_LIMIT - used),
    yearMonth,
  }
}
