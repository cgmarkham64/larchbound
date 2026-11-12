import Anthropic from '@anthropic-ai/sdk'
import { HttpError } from '../utils/routeHelpers'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const SYSTEM_PROMPT = `You are extracting structured data from a photo of a handwritten or printed hiking journal page.
Return ONLY a valid JSON object with these exact keys (omit any key where the value is not discernible):
- title: string — the day's title or headline
- milesCovered: number — distance hiked in miles
- elevationGainFt: number — elevation gain in feet
- tempLowF: number — low temperature in °F
- tempHighF: number — high temperature in °F
- weatherNotes: string — weather description (e.g. "Clear", "Partly Cloudy", "Rain")
- body: string — the main narrative text, preserving paragraph breaks with \\n\\n

Do not include markdown, explanation, or any text outside the JSON object.`

const BYTES_PER_KB = 1024
const KB_PER_MB = 1024
const MAX_IMAGE_MB = 5
// Anthropic's per-image limit is 5 MB of raw image data
const MAX_IMAGE_BYTES = MAX_IMAGE_MB * KB_PER_MB * BYTES_PER_KB
// Base64 is ~4/3 the size of the raw bytes
const BASE64_TO_BYTES_RATIO = 0.75

const VALID_MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const
type ImageMediaType = (typeof VALID_MEDIA_TYPES)[number]

export class ScanParseError extends Error {
  constructor(public raw: string) {
    super('Could not parse response from AI')
    this.name = 'ScanParseError'
  }
}

function assertImageFits(imageBase64: string) {
  const estimatedBytes = Math.ceil(imageBase64.length * BASE64_TO_BYTES_RATIO)
  if (estimatedBytes <= MAX_IMAGE_BYTES) return
  const sizeMB = (estimatedBytes / KB_PER_MB / BYTES_PER_KB).toFixed(1)
  throw new HttpError(
    413,
    `Image is too large (${sizeMB} MB). Please reduce it to under ${MAX_IMAGE_MB} MB before scanning — try lowering the resolution or compressing it first.`,
  )
}

const isImageMediaType = (value: string | undefined): value is ImageMediaType =>
  value !== undefined && (VALID_MEDIA_TYPES as readonly string[]).includes(value)

function parseScanJson(raw: string): Record<string, unknown> {
  // Strip markdown code fences if the model wraps the JSON
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    throw new ScanParseError(raw)
  }
}

export async function scanJournalImage(
  imageBase64: string,
  mediaType?: string,
): Promise<Record<string, unknown>> {
  assertImageFits(imageBase64)
  const resolvedMediaType: ImageMediaType = isImageMediaType(mediaType) ? mediaType : 'image/jpeg'

  const message = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: { type: 'base64', media_type: resolvedMediaType, data: imageBase64 },
          },
          { type: 'text', text: 'Extract the journal entry data from this image and return it as JSON.' },
        ],
      },
    ],
  })

  return parseScanJson(message.content[0].type === 'text' ? message.content[0].text : '')
}