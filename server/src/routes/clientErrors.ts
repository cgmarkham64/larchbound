import express, { Router } from 'express'
import { parseClientErrorReport } from '../utils/clientErrorReport'
import { createRateLimiter } from '../utils/rateLimit'

const router = Router()

const REPORT_WINDOW_MINUTES = 10
const REPORT_MAX_PER_WINDOW = 30
const MAX_REPORT_BYTES = '16kb'
const HTTP_NO_CONTENT = 204
const HTTP_BAD_REQUEST = 400

const reportLimiter = createRateLimiter({
  windowMinutes: REPORT_WINDOW_MINUTES,
  max: REPORT_MAX_PER_WINDOW,
  message: 'Too many error reports',
})

// Mounted ahead of the app-wide 10 MB JSON parser so this small cap applies instead.
router.use(express.json({ limit: MAX_REPORT_BYTES }))

// POST /api/client-errors — the browser reports crashes here (see src/lib/errorReporting.ts).
// Tagged source "client", which the CloudWatch client-error alarm filters on.
// The endpoint is public (so login/register crashes still get logged), but only
// signed-in reports log at error level: anonymous ones are warn, so a stranger
// with curl can fill the log but can't trip the alarm.
router.post('/', reportLimiter, (req, res) => {
  const report = parseClientErrorReport(req.body)
  if (!report) {
    res.status(HTTP_BAD_REQUEST).json({ error: 'Invalid error report' })
    return
  }
  const level = req.user ? 'error' : 'warn'
  req.log[level](
    { source: 'client', userSub: req.user?.sub, userAgent: req.headers['user-agent'], report },
    `Client error: ${report.message}`,
  )
  res.status(HTTP_NO_CONTENT).end()
})

export default router
