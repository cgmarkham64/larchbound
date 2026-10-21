import { randomUUID } from 'crypto'
import type { Request, Response } from 'express'
import pinoHttp from 'pino-http'
import { logger } from '../utils/logger'
import { HEALTH_PATHS } from '../routes/health'

const REQUEST_ID_HEADER = 'X-Request-Id'
const HTTP_SERVER_ERROR = 500
const HTTP_CLIENT_ERROR = 400

function levelFor(_req: Request, res: Response, err?: Error) {
  if (err || res.statusCode >= HTTP_SERVER_ERROR) return 'error'
  if (res.statusCode >= HTTP_CLIENT_ERROR) return 'warn'
  return 'info'
}

// One log line per request: id, method, path, status, duration, caller's sub.
// The id is echoed back as X-Request-Id so a user-reported failure can be
// matched to its log line. Health checks are skipped — the uptime monitor
// hits them every 30s from several regions and would drown everything else.
export const requestLogger = pinoHttp<Request, Response>({
  logger,
  genReqId: (_req, res) => {
    const id = randomUUID()
    res.setHeader(REQUEST_ID_HEADER, id)
    return id
  },
  autoLogging: { ignore: (req) => HEALTH_PATHS.includes(req.url ?? '') },
  customLogLevel: levelFor,
  // pino-http calls this at request start and again at finish; req.user only
  // exists by finish, so returning nothing until then binds userSub exactly once.
  customProps: (req) => (req.user ? { userSub: req.user.sub } : {}),
  serializers: {
    // raw.ip (Express, honours trust proxy) is the viewer's IP; the default
    // remoteAddress would be a CloudFront edge.
    req: (req: { id: string; method: string; url: string; raw: { ip?: string } }) => ({
      id: req.id,
      method: req.method,
      url: req.url,
      ip: req.raw.ip,
    }),
    res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
  },
})
