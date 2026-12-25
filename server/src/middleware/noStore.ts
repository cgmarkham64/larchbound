import type { NextFunction, Request, Response } from 'express'

// Every API response is one person's data (trips, contacts, packs), so nothing
// between them and the server may keep a copy: not the browser's disk cache,
// not CloudFront (whose /api/* behavior is CachingDisabled too), not a proxy.
export function noStore(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('Cache-Control', 'no-store')
  next()
}
