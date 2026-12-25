// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { hiddenContacts, shownContacts } from './contacts.helpers'
import { contactFormSchema, fromFormValues, toFormValues } from './contactForm.schema'
import { isPhoneNumber, telHref } from '../../lib/contacts'

const c = (id: string) => ({ id, name: `Person ${id}`, phone: '415-555-0142', expectsCheckIn: false })

describe('shownContacts', () => {
  const sources = { usual: [c('mom'), c('sam')], tripContacts: [c('sar')], hiddenContactIds: ['sam'] }

  it("shows the usual contacts not left off, then the trip's own, tagged", () => {
    expect(shownContacts(sources).map(x => [x.id, x.scope])).toEqual([['mom', 'usual'], ['sar', 'trip']])
  })

  it('lists the left-off ones, ignoring ids for contacts since deleted', () => {
    expect(hiddenContacts({ ...sources, hiddenContactIds: ['sam', 'gone'] }).map(x => x.id)).toEqual(['sam'])
  })
})

describe('contact form', () => {
  const valid = { name: ' Sam ', relationship: '', phone: '+1 (415) 555-0142 ext 4', expectsCheckIn: true }

  it('accepts a phone number as people write one, trimming text', () => {
    expect(contactFormSchema.parse(valid)).toEqual({ ...valid, name: 'Sam' })
  })

  it('rejects a missing name or a phone number it does not accept', () => {
    expect(contactFormSchema.safeParse({ ...valid, name: ' ' }).success).toBe(false)
    expect(contactFormSchema.safeParse({ ...valid, phone: '555-01' }).success).toBe(false)
  })

  it('round-trips a contact, leaving a blank relationship out', () => {
    expect(fromFormValues(toFormValues(c('a')), 'a')).toEqual(c('a'))
    expect(fromFormValues({ ...toFormValues(c('a')), relationship: 'Mom' }, 'a').relationship).toBe('Mom')
  })
})

describe('isPhoneNumber', () => {
  it.each([
    '555-0100', '(415) 555-0142', '+1 415.555.0142', '+44 20 7946 0958', '+1 (415) 555-0142 x12',
    '415-555-0142 ext. 4', '415 555 0142 #99', '+123456789012345',
  ])('accepts %s', phone => expect(isPhoneNumber(phone)).toBe(true))

  it.each([
    ['too few digits', '555-01'], ['a single digit', '5'], ['too many digits', '+1234567890123456'],
    ['only punctuation', '---'], ['words', 'call me'], ['letters in the number', 'tee 555 0100'],
    ['a + not at the start', '1+415 555 0142'], ['an extension with no number', '415 555 0142 x'],
    ['an extension mid-number', '415 x12 555 0142'], ['an emergency number', '911'],
  ])('rejects %s', (_why, phone) => expect(isPhoneNumber(phone)).toBe(false))
})

describe('telHref', () => {
  it('keeps digits and a leading +', () => {
    expect(telHref('+1 (415) 555-0142')).toBe('tel:+14155550142')
    expect(telHref('415.555.0142')).toBe('tel:4155550142')
  })

  it('dials an extension after a pause, not as part of the number', () => {
    expect(telHref('+1 (415) 555-0142 x12')).toBe('tel:+14155550142,12')
    expect(telHref('415-555-0142 ext. 4')).toBe('tel:4155550142,4')
  })
})
