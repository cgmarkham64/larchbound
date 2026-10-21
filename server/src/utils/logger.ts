import pino from 'pino'

const IS_PRODUCTION = process.env.NODE_ENV === 'production'

// Request bodies are never logged; these paths cover the places a secret could
// still slip in via headers or an error object that captured its request config.
const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-origin-verify"]',
  'err.config.headers',
  '*.password',
]

// Production writes one JSON object per line to stdout; Docker's awslogs driver
// ships each line to CloudWatch, where a metric filter on `level` drives alerts
// (pino levels: 40 warn, 50 error, 60 fatal). Local dev gets pretty output instead.
export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  redact: { paths: REDACT_PATHS, censor: '[redacted]' },
  ...(IS_PRODUCTION ? {} : { transport: { target: 'pino-pretty', options: { colorize: true } } }),
})

/** Normalizes a thrown value so pino serializes it with a message and stack. */
export function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value))
}
