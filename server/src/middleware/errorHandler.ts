import { Request, Response, NextFunction } from 'express'
import { toError } from '../utils/logger'
import { clientErrorFor } from '../utils/routeHelpers'

const HTTP_SERVER_ERROR = 500

// body-parser and http-errors set a numeric `status` on the errors they throw
// (e.g. 400 malformed JSON, 413 payload too large).
function statusOf(err: unknown): number {
  if (typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number') {
    return err.status
  }
  return HTTP_SERVER_ERROR
}

// Last-resort handler for errors that don't go through asyncRoute (body parsing,
// sync throws in middleware, Express 5's auto-forwarded promise rejections).
// Replaces Express's default HTML error page with JSON, which the frontend
// expects, and hands real failures to the request log line via res.err.
export function errorHandler(err: unknown, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) {
    next(err)
    return
  }
  const clientError = clientErrorFor(err)
  if (clientError) {
    res.status(clientError.status).json({ error: clientError.message })
    return
  }
  const status = statusOf(err)
  if (status >= HTTP_SERVER_ERROR) {
    res.err = toError(err)
    res.status(status).json({ error: 'Internal server error' })
    return
  }
  res.status(status).json({ error: err instanceof Error ? err.message : 'Bad request' })
}
