import { Request, Response, RequestHandler } from 'express'
import mongoose from 'mongoose'
import type { UserPreferences, UserRole } from '../models/UserProfile'
import { toError } from './logger'

export function formatUserResponse(
  sub: string,
  email: string,
  name: string,
  profile?: { avatarUrl?: string | null; preferences?: UserPreferences | null; role?: UserRole | null } | null,
): { id: string; email: string; name: string; avatarUrl: string | null; role: UserRole; preferences?: UserPreferences } {
  const base = { id: sub, email, name, avatarUrl: profile?.avatarUrl ?? null, role: profile?.role ?? 'user' }
  return profile?.preferences ? { ...base, preferences: profile.preferences } : base
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
    this.name = 'HttpError'
  }
}

const DUPLICATE_KEY_CODE = 11000

/** A write that collided with a unique index. */
export function isDuplicateKeyError(err: unknown): boolean {
  return err instanceof mongoose.mongo.MongoServerError && err.code === DUPLICATE_KEY_CODE
}

/**
 * The client's fault, not ours: a value Mongoose couldn't cast or validate
 * (bad id, date, missing required field) is a 400, a unique-index clash a 409.
 * Mapping them here keeps bad input from logging as a 500 — which pages us.
 */
export function clientErrorFor(err: unknown): HttpError | null {
  if (err instanceof HttpError) return err
  if (err instanceof mongoose.Error.CastError) return new HttpError(400, `Invalid ${err.path}`)
  if (err instanceof mongoose.Error.ValidationError) {
    return new HttpError(400, `Invalid ${Object.keys(err.errors).join(', ')}`)
  }
  if (isDuplicateKeyError(err)) return new HttpError(409, 'Already exists')
  return null
}

type AsyncHandler = (req: Request, res: Response) => Promise<unknown>

export function asyncRoute(fn: AsyncHandler): RequestHandler {
  return (req, res) => {
    fn(req, res).catch((err: unknown) => {
      const clientError = clientErrorFor(err)
      if (clientError) {
        res.status(clientError.status).json({ error: clientError.message })
      } else {
        // pino-http attaches res.err (stack included) to this request's log line.
        res.err = toError(err)
        res.status(500).json({ error: 'Internal server error' })
      }
    })
  }
}

export function requireOwner(ownerSub: string, sub: string): void {
  if (ownerSub !== sub) throw new HttpError(403, 'Forbidden')
}