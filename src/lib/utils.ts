import { isAxiosError } from 'axios'
import type { CSSProperties } from 'react'
import { z } from 'zod'

export const HTTP_FORBIDDEN = 403
export const HTTP_NOT_FOUND = 404
const HTTP_CLIENT_ERROR_MIN = 400
const HTTP_SERVER_ERROR_MIN = 500
const HTTP_REQUEST_TIMEOUT = 408
const HTTP_TOO_MANY_REQUESTS = 429
const TRANSIENT_CLIENT_ERRORS = new Set([HTTP_REQUEST_TIMEOUT, HTTP_TOO_MANY_REQUESTS])

export function isOwnedBy(ownerSub: string | undefined, userId: string | undefined): boolean {
  return !!userId && ownerSub === userId
}

// Shared amber-highlight styling for toggle/chip-style buttons (filter chips,
// role selectors) — active state gets the amber treatment, inactive stays neutral.
export function toggleChipStyle(active: boolean): CSSProperties {
  return {
    background:  active ? 'var(--amber-dim)' : 'var(--surface-2)',
    borderColor: active ? 'var(--amber-border)' : 'var(--border)',
    color:       active ? 'var(--amber)' : 'var(--text-dim)',
  }
}

export function initials(name: string | undefined): string {
  if (!name) return '?'
  return name.split(' ').filter(Boolean).map((w) => w[0]).join('').toUpperCase().slice(0, 2)
}

// HTTP status of a failed axios request, or undefined for network errors / non-axios errors.
export function httpStatusOf(err: unknown): number | undefined {
  return isAxiosError(err) ? err.response?.status : undefined
}

// 4xx responses (not found, forbidden, bad id…) won't change on retry —
// except timeouts and rate limits, which are worth backing off and retrying.
export function isClientError(err: unknown): boolean {
  const status = httpStatusOf(err)
  return status !== undefined
    && status >= HTTP_CLIENT_ERROR_MIN
    && status < HTTP_SERVER_ERROR_MIN
    && !TRANSIENT_CLIENT_ERRORS.has(status)
}

// The API's error responses are `{ error: string }`; anything else (an HTML error
// page from a proxy, a network failure) has no message worth showing.
const apiErrorBodySchema = z.object({ error: z.string() })

export function extractApiError(err: unknown): string | undefined {
  if (!isAxiosError(err)) return undefined
  const body = apiErrorBodySchema.safeParse(err.response?.data)
  return body.success ? body.data.error : undefined
}

// Guards against javascript:/data: URIs sneaking into href attributes from
// user-entered or AI-suggested links (e.g. permit resource URLs).
export function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * A collaborator's effective share role. A missing role means edit on a pending
 * invite (the server accepts it as edit) but read on a member, since the server
 * sends legacy bare-sub members as edit already and only lets an explicit edit write.
 */
export function collaboratorRole(role: 'read' | 'edit' | undefined, pending = false): 'read' | 'edit' {
  return role ?? (pending ? 'edit' : 'read')
}

/** Display label for a collaborator's share role. */
export function roleLabel(role: 'read' | 'edit' | undefined, pending = false): string {
  return collaboratorRole(role, pending) === 'edit' ? 'Editor' : 'Viewer'
}
