import type { RequestParamHandler } from 'express'
import { Types } from 'mongoose'

export function validObjectId(id: string | string[]): boolean {
  return typeof id === 'string' && Types.ObjectId.isValid(id)
}

/** `router.param('id', rejectInvalidId)` — 400s a malformed :id before any handler runs. */
export const rejectInvalidId: RequestParamHandler = (_req, res, next, id) => {
  if (!validObjectId(id)) {
    res.status(400).json({ error: 'Invalid id' })
    return
  }
  next()
}
