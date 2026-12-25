import { HttpError } from './routeHelpers'
import { isPlainObject } from './isPlainObject'

// Emergency contacts are other people's details (third-party PII): only what
// a rescue needs is accepted — no free-text notes — and they're never logged,
// shown to trip partners, or sent to an AI model. Mirrored in src/lib/contacts.ts.
export const MAX_CONTACTS = 20
export const MAX_CONTACT_NAME = 80
export const MAX_CONTACT_RELATIONSHIP = 60
export const MAX_CONTACT_PHONE = 30
const MAX_ID_LENGTH = 64

// A phone number: an optional leading +, then digits with the spacing and
// punctuation people write them with, then optionally an extension at the end
// ("x12", "ext. 12", "#12"). 7–15 digits before the extension: 15 is the
// international (E.164) maximum, 7 a local number without its area code.
const MIN_PHONE_DIGITS = 7
const MAX_PHONE_DIGITS = 15
const PHONE_EXTENSION = /\s*(?:ext\.?|x|#)\s*\d{1,6}$/i
const PHONE_MAIN = /^\+?[\d\s().-]+$/

export function isPhoneNumber(phone: string): boolean {
  const main = phone.trim().replace(PHONE_EXTENSION, '')
  const digits = main.replace(/\D/g, '').length
  return PHONE_MAIN.test(main) && digits >= MIN_PHONE_DIGITS && digits <= MAX_PHONE_DIGITS
}

export interface EmergencyContact {
  id: string
  name: string
  relationship?: string
  phone: string
  /** Expects to hear from them, and raises the alarm if they're overdue. */
  expectsCheckIn: boolean
}

/** A contact as Mongoose hands it back: an unset optional field may come back null. */
export type StoredContact = Omit<EmergencyContact, 'relationship'> & { relationship?: string | null }

/** Just a contact's fields, for a response. */
export function contactFields({ id, name, relationship, phone, expectsCheckIn }: StoredContact): EmergencyContact {
  return { id, name, ...(relationship ? { relationship } : {}), phone, expectsCheckIn }
}

function requiredText(value: unknown, field: string, max: number, at: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new HttpError(400, `${at}: ${field} is required`)
  if (value.trim().length > max) throw new HttpError(400, `${at}: ${field} is over ${max} characters`)
  return value.trim()
}

function optionalText(value: unknown, field: string, max: number, at: string): string | undefined {
  if (value === undefined || value === null || value === '') return undefined
  return requiredText(value, field, max, at)
}

function parsePhone(value: unknown, at: string): string {
  const phone = requiredText(value, 'phone', MAX_CONTACT_PHONE, at)
  if (!isPhoneNumber(phone)) throw new HttpError(400, `${at}: phone must be a phone number`)
  return phone
}

function parseContact(value: unknown, index: number): EmergencyContact {
  const at = `Contact ${index + 1}`
  if (!isPlainObject(value)) throw new HttpError(400, `${at} must be an object`)
  const { id, expectsCheckIn = false } = value
  if (typeof id !== 'string' || !id || id.length > MAX_ID_LENGTH) throw new HttpError(400, `${at} needs an id`)
  if (typeof expectsCheckIn !== 'boolean') throw new HttpError(400, `${at}: expectsCheckIn must be true or false`)
  const relationship = optionalText(value.relationship, 'relationship', MAX_CONTACT_RELATIONSHIP, at)
  return {
    id,
    name: requiredText(value.name, 'name', MAX_CONTACT_NAME, at),
    ...(relationship ? { relationship } : {}),
    phone: parsePhone(value.phone, at),
    expectsCheckIn,
  }
}

function uniqueIds<T>(list: T[], idOf: (item: T) => string, label: string): T[] {
  if (new Set(list.map(idOf)).size !== list.length) throw new HttpError(400, `${label} ids must be unique`)
  return list
}

/** A list of contacts: at most MAX_CONTACTS, each id once; anything but the known fields is dropped. */
export function parseContacts(value: unknown, label = 'contacts'): EmergencyContact[] {
  if (!Array.isArray(value)) throw new HttpError(400, `${label} must be an array`)
  if (value.length > MAX_CONTACTS) throw new HttpError(400, `At most ${MAX_CONTACTS} ${label}`)
  return uniqueIds(value.map(parseContact), (c) => c.id, label)
}

/** Ids of the caller's usual contacts left off one trip. */
export function parseContactIds(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) throw new HttpError(400, `${label} must be an array`)
  if (value.length > MAX_CONTACTS) throw new HttpError(400, `At most ${MAX_CONTACTS} ${label}`)
  const ids = value.map((id) => {
    if (typeof id !== 'string' || !id || id.length > MAX_ID_LENGTH) throw new HttpError(400, `${label} must be ids`)
    return id
  })
  return uniqueIds(ids, (id) => id, label)
}
