import rateLimit from 'express-rate-limit'

const MS_PER_MINUTE = 60_000

interface LimiterOptions {
  windowMinutes: number
  max: number
  message: string
}

// Tests (and Playwright) drive many requests from one IP — e.g. register is
// capped at 5/hour. NEVER set RATE_LIMITS_DISABLED in SSM or production.
function rateLimitsDisabled(): boolean {
  return process.env.RATE_LIMITS_DISABLED === 'true'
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
