import rateLimit from 'express-rate-limit'
import { logger } from './logger'

const MS_PER_MINUTE = 60_000

interface LimiterOptions {
  windowMinutes: number
  max: number
  message: string
}

// Tests (and Playwright) drive many requests from one IP — e.g. register is
// capped at 5/hour. NEVER set RATE_LIMITS_DISABLED in SSM or production; the
// production image (NODE_ENV=production, server/Dockerfile) ignores it anyway.
function disableFlagSet(): boolean {
  return process.env.RATE_LIMITS_DISABLED === 'true'
}

function isProduction(): boolean {
  return process.env.NODE_ENV === 'production'
}

function rateLimitsDisabled(): boolean {
  return disableFlagSet() && !isProduction()
}

/** Called at startup, so a test-only flag that reached production config shows up in the logs. */
export function warnIfRateLimitFlagIgnored(): void {
  if (disableFlagSet() && isProduction()) {
    logger.warn('RATE_LIMITS_DISABLED is set but ignored in production — remove it from the environment')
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
