import { LocalUser } from '../models/LocalUser'
import { HttpError } from '../utils/routeHelpers'

export const DEFAULT_MAX_BETA_USERS = 20

const HTTP_FORBIDDEN = 403

export function maxBetaUsers(): number {
  const parsed = Number(process.env.MAX_BETA_USERS)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_MAX_BETA_USERS
}

export function capExemptEmails(): string[] {
  return (process.env.BETA_CAP_EXEMPT_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
}

function countBetaUsers(): Promise<number> {
  return LocalUser.countDocuments({ email: { $nin: capExemptEmails() } })
}

export interface RegistrationStatus {
  open: boolean
  remaining: number
}

export async function getRegistrationStatus(): Promise<RegistrationStatus> {
  const remaining = Math.max(0, maxBetaUsers() - (await countBetaUsers()))
  return { open: remaining > 0, remaining }
}

// Count-then-insert isn't atomic: two signups racing for the last spot can both
// pass. Acceptable for a ~20-user beta behind a 5/hour/IP register limiter.
export async function requireRegistrationOpen(email: string): Promise<void> {
  if (capExemptEmails().includes(email.toLowerCase())) return
  const { open } = await getRegistrationStatus()
  if (!open) {
    throw new HttpError(
      HTTP_FORBIDDEN,
      'The LarchBound beta is full right now — check back for the next round.'
    )
  }
}
