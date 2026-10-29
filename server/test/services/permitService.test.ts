import { beforeEach, describe, expect, it, vi } from 'vitest'
import { lastUserMessage, textResponse, webSearchResponse } from '../anthropic'
import { lookupPermit, pickZoneProduct, suggestPermits } from '../../src/services/permitService'
import type { PermitLink, TripPermitInput, ZoneProductInput } from '../../src/services/permitService'

const { create } = vi.hoisted(() => ({ create: vi.fn() }))
vi.mock('@anthropic-ai/sdk', () => ({ default: class { messages = { create } } }))

beforeEach(() => create.mockReset())

const TRIP: TripPermitInput = {
  title: 'Enchantments', location: 'Alpine Lakes Wilderness, WA',
  startDate: '2026-09-20', endDate: '2026-09-23', partySize: 3,
}

describe('suggestPermits', () => {
  it('scores each link by its domain and fills a missing title from the URL', async () => {
    create.mockResolvedValue(webSearchResponse('```json\n' + JSON.stringify([
      { url: 'https://www.recreation.gov/permits/233273', title: 'Enchantment Permit Area', description: 'Lottery' },
      { url: 'https://www.fs.usda.gov/okawen', title: 'Okanogan-Wenatchee NF' },
      { url: 'https://www.pcta.org/permits' },
      { url: 'https://www.alltrails.com/trail/enchantments', title: 'AllTrails' },
      { url: 'https://example.org/blog', title: 'A blog' },
    ]) + '\n```'))

    const { links } = await suggestPermits(TRIP)

    expect(links.map((l) => l.tier)).toEqual(['official', 'official', 'partner', 'community', 'community'])
    expect(links[2]).toEqual({ url: 'https://www.pcta.org/permits', title: 'https://www.pcta.org/permits', description: '', tier: 'partner' })
  })

  it('drops entries without a URL', async () => {
    create.mockResolvedValue(webSearchResponse(JSON.stringify([{ title: 'No link' }, { url: '' }, null, { url: 'https://recreation.gov/x' }])))
    const { links } = await suggestPermits(TRIP)
    expect(links.map((l) => l.url)).toEqual(['https://recreation.gov/x'])
  })

  it.each([
    ['prose', 'I could not find anything definitive.'],
    ['an object, not an array', '{"url": "https://recreation.gov"}'],
    ['no text at all', ''],
  ])('returns no links for %s', async (_case, text) => {
    create.mockResolvedValue(webSearchResponse(text))
    await expect(suggestPermits(TRIP)).resolves.toEqual({ links: [] })
  })

  // Regression: cited spans come back as separate text blocks, and only the last was parsed.
  it('reads an answer split across text blocks by citations', async () => {
    create.mockResolvedValue(webSearchResponse('[{"url": "https://recreation.gov/permits/233273", "title": "', 'Enchantment Permit Area', '"}]'))
    const { links } = await suggestPermits(TRIP)
    expect(links).toEqual([{ url: 'https://recreation.gov/permits/233273', title: 'Enchantment Permit Area', description: '', tier: 'official' }])
  })

  it('tells the model about a known long-distance trail and the route\'s shape', async () => {
    create.mockResolvedValue(webSearchResponse('[]'))
    const coords = Array.from({ length: 300 }, (_, i): [number, number, number] => [-120 - i / 1000, 47 + i / 1000, 1500 + i])

    await suggestPermits({ ...TRIP, title: 'PCT Section J', gpxCoords: coords })

    const message = lastUserMessage(create)
    expect(message).toContain('pcta.org')
    expect(message).toContain('Route start: lon=-120, lat=47, ele=1500m')
    expect(message).toContain('Route end:   lon=-120.299, lat=47.299, ele=1799m')
    expect(message).toContain('30 of 300 total')
  })
})

describe('lookupPermit', () => {
  const LINKS: PermitLink[] = [{ url: 'https://recreation.gov/permits/233273', title: 'Enchantment Permit Area', description: '', tier: 'official' }]

  it('passes through a well-formed answer', async () => {
    create.mockResolvedValue(webSearchResponse(JSON.stringify({
      name: 'Enchantment Permit Area', agency: 'Okanogan-Wenatchee NF', type: 'lottery',
      why: 'Overnight stays in the core zone.', url: 'https://recreation.gov/permits/233273',
      criticalDates: [{ label: 'Application opens', dateStr: '2026-02-15', timeStr: '07:00', tone: 'amber' }],
      confidence: 'high', verificationNote: 'Check the zone you applied for.',
    })))

    await expect(lookupPermit('enchantments permit', TRIP, LINKS)).resolves.toEqual({
      name: 'Enchantment Permit Area', agency: 'Okanogan-Wenatchee NF', type: 'lottery',
      why: 'Overnight stays in the core zone.', url: 'https://recreation.gov/permits/233273',
      criticalDates: [{ label: 'Application opens', dateStr: '2026-02-15', timeStr: '07:00', tone: 'amber' }],
      confidence: 'high', verificationNote: 'Check the zone you applied for.',
    })
    expect(lastUserMessage(create)).toContain('[official] Enchantment Permit Area: https://recreation.gov/permits/233273')
  })

  it('finds the JSON object inside surrounding prose', async () => {
    create.mockResolvedValue(webSearchResponse('Here is what I found:\n{"name": "Mount Whitney Permit", "type": "lottery"}\nGood luck!'))
    const result = await lookupPermit('whitney', TRIP, [])
    expect(result).toMatchObject({ name: 'Mount Whitney Permit', type: 'lottery' })
  })

  it('reads an answer split across text blocks by citations', async () => {
    create.mockResolvedValue(webSearchResponse('{"name": "', 'Enchantment Permit Area', '", "type": "lottery", "confidence": "high"}'))
    const result = await lookupPermit('enchantments', TRIP, [])
    expect(result).toMatchObject({ name: 'Enchantment Permit Area', type: 'lottery', confidence: 'high' })
  })

  it('replaces unknown or missing values with safe defaults', async () => {
    create.mockResolvedValue(textResponse(JSON.stringify({ type: 'golden-ticket', confidence: 'certain', url: '' })))

    const result = await lookupPermit('mystery permit', TRIP, [])

    expect(result).toEqual({
      name: 'mystery permit', agency: '', type: 'reservation', why: '', url: undefined,
      criticalDates: [], confidence: 'low', verificationNote: 'Verify all details with the issuing agency before booking.',
    })
  })

  it('cleans up critical dates: bad dates and tones, 12-hour times, entries without a label', async () => {
    create.mockResolvedValue(textResponse(JSON.stringify({
      criticalDates: [
        { label: 'Booking opens', dateStr: 'March 1st', timeStr: '8 a.m. MT', tone: 'sky' },
        { label: 'Noon release', timeStr: '12 pm', tone: 'pine' },
        { label: 'Midnight cutoff', timeStr: '12 a.m.', tone: 'red' },
        { label: 'Morning', timeStr: '9:05' },
        { label: 'Vague', timeStr: 'morning' },
        { dateStr: '2026-03-01' },
      ],
    })))

    const { criticalDates } = await lookupPermit('x', TRIP, [])

    expect(criticalDates).toEqual([
      { label: 'Booking opens', timeStr: '08:00', tone: 'sky' },
      { label: 'Noon release', timeStr: '12:00', tone: 'pine' },
      { label: 'Midnight cutoff', timeStr: '00:00', tone: 'amber' },
      { label: 'Morning', timeStr: '09:05', tone: 'amber' },
      { label: 'Vague', tone: 'amber' },
    ])
  })

  it('falls back to a low-confidence stub when nothing parses', async () => {
    create.mockResolvedValue(webSearchResponse('Sorry, I could not find that permit.'))
    const result = await lookupPermit('nonexistent', TRIP, [])
    expect(result).toMatchObject({ name: 'nonexistent', type: 'reservation', confidence: 'low', criticalDates: [] })
    expect(result.verificationNote).toMatch(/verify permit requirements directly/)
  })
})

// Regression: an HH:MM time ignored its am/pm, so "7:30 p.m." became 07:30.
describe('lookupPermit critical-date times', () => {
  it.each([
    ['7:30pm', '19:30'],
    ['8:30 p.m. MT', '20:30'],
    ['12:00 a.m.', '00:00'],
    ['12:15 PM', '12:15'],
    ['6 AM PST', '06:00'],
    ['25:00', undefined],
    ['8', undefined],
  ])('%s → %s', async (timeStr, expected) => {
    create.mockResolvedValue(textResponse(JSON.stringify({ criticalDates: [{ label: 'Opens', timeStr, tone: 'sky' }] })))
    const { criticalDates } = await lookupPermit('x', TRIP, [])
    expect(criticalDates[0]?.timeStr).toBe(expected)
  })
})

describe('pickZoneProduct', () => {
  const ZONE: ZoneProductInput = {
    zoneName: 'Snow Zone', agency: 'Okanogan-Wenatchee NF', nights: 2,
    seasonStart: '05-15', seasonEnd: '10-31',
    recgov: { overnight_full_season: 'full-1', overnight_3day: 'three-1', large_group_day: 'group-1' },
    campfiresAllowed: false, bearCanisterRequired: false, designatedSitesOnly: true,
  }

  it('accepts a pick that is one of the zone\'s products', async () => {
    create.mockResolvedValue(textResponse(JSON.stringify({ productId: 'full-1', productLabel: 'Full season', why: 'Long stay.', confidence: 'high' })))
    await expect(pickZoneProduct(ZONE, 2)).resolves.toEqual({ productId: 'full-1', productLabel: 'Full season', why: 'Long stay.', confidence: 'high' })
  })

  it('replaces an invented product id with the default for the trip, and an odd confidence with medium', async () => {
    create.mockResolvedValue(textResponse(JSON.stringify({ productId: 'made-up', why: 'Hmm.', confidence: 'sure' })))
    await expect(pickZoneProduct(ZONE, 2)).resolves.toEqual({
      productId: 'three-1', productLabel: '3-day overnight permit', why: 'Hmm.', confidence: 'medium',
    })
  })

  it.each([
    ['a short stay', 2, 2, 'three-1'],
    ['a long stay', 5, 2, 'full-1'],
    ['a large group', 2, 8, 'group-1'],
  ])('falls back to the rule-based product for %s when nothing parses', async (_case, nights, partySize, productId) => {
    create.mockResolvedValue(textResponse('not json'))
    const result = await pickZoneProduct({ ...ZONE, nights }, partySize)
    expect(result).toMatchObject({ productId, confidence: 'low' })
  })

  it('passes the server-derived party size to the model', async () => {
    create.mockResolvedValue(textResponse('{}'))
    await pickZoneProduct(ZONE, 4)
    expect(lastUserMessage(create)).toContain('Party size: 4')
  })
})
