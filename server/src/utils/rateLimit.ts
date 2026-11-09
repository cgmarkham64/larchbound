import rateLimit from 'express-rate-limit'
import { logger } from './logger'

const MS_PER_MINUTE = 60_000

interface LimiterOptions {
  windowMinutes: number
  max: number
  message: string
}

const TEST_NODE_ENV = 'test'

// Tests (and Playwright) drive many requests from one IP — e.g. register is
// capped at 5/hour. NEVER set RATE_LIMITS_DISABLED in SSM or production. It
// only counts when NODE_ENV is explicitly "test" (vitest.config.mts,
// playwright.config.ts), so a production run that never set NODE_ENV — the
// manual `node dist/index.js` fallback — still enforces every limit.
function disableFlagSet(): boolean {
  return process.env.RATE_LIMITS_DISABLED === 'true'
}

function isTestRun(): boolean {
  return process.env.NODE_ENV === TEST_NODE_ENV
}

function rateLimitsDisabled(): boolean {
  return disableFlagSet() && isTestRun()
}

/** Called at startup, so a test-only flag that reached a real environment's config shows up in the logs. */
export function warnIfRateLimitFlagIgnored(): void {
  if (disableFlagSet() && !isTestRun()) {
    logger.warn('RATE_LIMITS_DISABLED is set but ignored outside NODE_ENV=test — remove it from the environment')
  }
}

/** Per-IP limiter with the app's standard headers and JSON error body. */
export function createRateLimiter({ windowMinutes, max, message }: LimiterOptions) {
  return rateLimit({
    windowMs: windowMinutes * MS_PER_MINUTE,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: message },
    skip: rateLimitsDisabled,
  })
}
