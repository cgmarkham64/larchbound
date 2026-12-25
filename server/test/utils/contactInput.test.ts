import { describe, expect, it } from 'vitest'
import { isPhoneNumber } from '../../src/utils/contactInput'

// Mirrors src/components/contacts/contacts.test.ts — the client's form uses the same rule.
describe('isPhoneNumber', () => {
  it.each([
    '555-0100', '(415) 555-0142', '+1 415.555.0142', '+44 20 7946 0958', '+1 (415) 555-0142 x12',
    '415-555-0142 ext. 4', '415 555 0142 #99', '+123456789012345',
  ])('accepts %s', phone => expect(isPhoneNumber(phone)).toBe(true))

  it.each([
    ['too few digits', '555-01'], ['too many digits', '+1234567890123456'], ['only punctuation', '---'],
    ['words', 'call me'], ['letters in the number', 'tee 555 0100'], ['a + not at the start', '1+415 555 0142'],
    ['an extension with no number', '415 555 0142 x'], ['an extension mid-number', '415 x12 555 0142'], ['an emergency number', '911'],
  ])('rejects %s', (_why, phone) => expect(isPhoneNumber(phone)).toBe(false))
})
