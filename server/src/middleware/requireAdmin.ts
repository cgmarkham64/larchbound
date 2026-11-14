import { Request, Response, NextFunction } from 'express'
import { ADMIN_ROLE, UserProfile } from '../models/UserProfile'

// After requireAuth. The role lives on UserProfile (set by hand in Atlas), not
// in the token, so revoking it takes effect on the next request.
export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const profile = await UserProfile.findOne({ sub: req.user.sub }).select('role').lean()
    if (profile?.role !== ADMIN_ROLE) {
      res.status(403).json({ error: 'Admins only' })
      return
    }
    next()
  } catch (err) {
    next(err)
  }
}