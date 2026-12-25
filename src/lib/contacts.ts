import { z } from 'zod'
import { api } from './api'

// Mirrors server/src/utils/contactInput.ts. Emergency contacts are other
// people's details: kept out of the persisted auth store, never shown to trip
// partners, and never sent to an AI model.
export const MAX_CONTACTS = 20
export const MAX_CONTACT_NAME = 80
export const MAX_CONTACT_RELATIONSHIP = 60
export const MAX_CONTACT_PHONE = 30

// A phone number: an optional leading +, then digits with the spacing and
// punctuation people write them with, then optionally an extension at the end
// ("x12", "ext. 12", "#12"). 7–15 digits before the extension: 15 is the
// international (E.164) maximum, 7 a local number without its area code.
const MIN_PHONE_DIGITS = 7
const MAX_PHONE_DIGITS = 15
const PHONE_EXTENSION = /\s*(?:ext\.?|x|#)\s*(\d{1,6})$/i
const PHONE_MAIN = /^\+?[\d\s().-]+$/

/** A tel: link — the number's digits (and a leading +), then a pause and the extension, if any. */
export function telHref(phone: string): string {
  const trimmed = phone.trim()
  const extension = PHONE_EXTENSION.exec(trimmed)?.[1]
  const number = trimmed.replace(PHONE_EXTENSION, '').replace(/(?!^\+)\D/g, '')
  return `tel:${number}${extension ? `,${extension}` : ''}`
}

export function isPhoneNumber(phone: string): boolean {
  const main = phone.trim().replace(PHONE_EXTENSION, '')
  const digits = main.replace(/\D/g, '').length
  return PHONE_MAIN.test(main) && digits >= MIN_PHONE_DIGITS && digits <= MAX_PHONE_DIGITS
}

export const emergencyContactSchema = z.object({
  id: z.string(),
  name: z.string(),
  relationship: z.string().optional(),
  phone: z.string(),
  expectsCheckIn: z.boolean(),
})

export type EmergencyContact = z.infer<typeof emergencyContactSchema>

const contactsResponseSchema = z.object({ contacts: z.array(emergencyContactSchema) })

/** The caller's usual contacts — the ones every trip starts with. */
export async function fetchMyContacts(): Promise<EmergencyContact[]> {
  const { data } = await api.get<unknown>('/api/auth/me/contacts')
  return contactsResponseSchema.parse(data).contacts
}

export async function saveMyContacts(contacts: EmergencyContact[]): Promise<void> {
  await api.put('/api/auth/me/contacts', { contacts })
}
