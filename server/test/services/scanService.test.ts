import { beforeEach, describe, expect, it, vi } from 'vitest'
import { textResponse } from '../anthropic'
import { HttpError } from '../../src/utils/routeHelpers'
import { ScanParseError, scanJournalImage } from '../../src/services/scanService'

const { create } = vi.hoisted(() => ({ create: vi.fn() }))
vi.mock('@anthropic-ai/sdk', () => ({ default: class { messages = { create } } }))

beforeEach(() => create.mockReset())

const SMALL_IMAGE = 'aGVsbG8='
// Base64 is ~4/3 the raw size, so this decodes to just over the 5 MB cap.
const OVERSIZED_IMAGE = 'A'.repeat(Math.ceil((5 * 1024 * 1024 + 1) / 0.75))

function sentMediaType(): unknown {
  return create.mock.lastCall?.[0]?.messages?.[0]?.content?.[0]?.source?.media_type
}

describe('scanJournalImage', () => {
  it('parses the JSON, with or without a code fence', async () => {
    const entry = { title: 'Day 2', milesCovered: 9.5, body: 'Goats.' }
    create.mockResolvedValueOnce(textResponse(JSON.stringify(entry)))
    create.mockResolvedValueOnce(textResponse('```json\n' + JSON.stringify(entry) + '\n```'))

    await expect(scanJournalImage(SMALL_IMAGE, 'image/png')).resolves.toEqual(entry)
    await expect(scanJournalImage(SMALL_IMAGE, 'image/png')).resolves.toEqual(entry)
  })

  it('rejects an oversized image with a 413 before calling the model', async () => {
    const err = await scanJournalImage(OVERSIZED_IMAGE, 'image/jpeg').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(HttpError)
    expect(err).toMatchObject({ status: 413 })
    expect(create).not.toHaveBeenCalled()
  })

  it.each([
    ['image/webp', 'image/webp'],
    ['image/heic', 'image/jpeg'],
    [undefined, 'image/jpeg'],
  ])('sends %s as %s', async (given, sent) => {
    create.mockResolvedValue(textResponse('{}'))
    await scanJournalImage(SMALL_IMAGE, given)
    expect(sentMediaType()).toBe(sent)
  })

  it('throws a ScanParseError carrying the raw reply when it isn\'t JSON', async () => {
    create.mockResolvedValue(textResponse('I cannot read this handwriting.'))
    const err = await scanJournalImage(SMALL_IMAGE).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ScanParseError)
    expect(err).toMatchObject({ raw: 'I cannot read this handwriting.' })
  })
})
