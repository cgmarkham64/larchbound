import { z } from 'zod'
import {
  isPhoneNumber, MAX_CONTACT_NAME, MAX_CONTACT_PHONE, MAX_CONTACT_RELATIONSHIP, type EmergencyContact,
} from '../../lib/contacts'

export const contactFormSchema = z.object({
  name: z.string().trim().min(1, 'Add their name').max(MAX_CONTACT_NAME),
  relationship: z.string().trim().max(MAX_CONTACT_RELATIONSHIP),
  phone: z.string().trim().min(1, 'Add a phone number').max(MAX_CONTACT_PHONE)
    .refine(isPhoneNumber, 'Enter the full number, with area code; an extension goes at the end (x12)'),
  expectsCheckIn: z.boolean(),
})

export type ContactValues = z.infer<typeof contactFormSchema>

export const EMPTY_CONTACT: ContactValues = { name: '', relationship: '', phone: '', expectsCheckIn: false }

export function toFormValues(c: EmergencyContact): ContactValues {
  return { name: c.name, relationship: c.relationship ?? '', phone: c.phone, expectsCheckIn: c.expectsCheckIn }
}

export function fromFormValues(values: ContactValues, id: string): EmergencyContact {
  const { relationship, ...rest } = values
  return { id, ...rest, ...(relationship ? { relationship } : {}) }
}
