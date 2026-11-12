import Anthropic from '@anthropic-ai/sdk'
import { answerText, extractJsonObject } from '../utils/aiResponse'
import { salvageProductChanges, type ProductChanges } from '../utils/gearProductInput'
import { GEAR_CATEGORIES } from '../utils/gearConstants'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

// Same model and search budget as the permit lookup.
const LOOKUP_MODEL = 'claude-sonnet-4-6'
const LOOKUP_MAX_TOKENS = 1024
const LOOKUP_MAX_SEARCHES = 3

const CONFIDENCES = ['high', 'medium', 'low'] as const
type Confidence = (typeof CONFIDENCES)[number]

export interface GearLookupResult {
  /** A pre-fill for the add-gear form — the person checks it before anything is saved. */
  product: ProductChanges
  confidence: Confidence
}

const LOOKUP_SYSTEM_PROMPT = `You look up backpacking gear specs for a hiking app's shared gear catalog.
Search the manufacturer's site first; use retailers only when the manufacturer lists nothing.

Respond with ONLY a JSON object, no prose:
{
  "brand": "manufacturer name as they write it",
  "name": "model name without the brand, e.g. \\"Mariposa 60\\"",
  "category": one of ${GEAR_CATEGORIES.map((c) => `"${c}"`).join(', ')},
  "link": "the manufacturer's product page URL",
  "weightGrams": number — only when the product comes in one size,
  "variants": [{ "label": "size name, e.g. \\"Medium\\"", "weightGrams": number }] — one per size, [] if one size,
  "volumeL": number — packs and food storage only, or how much a water bottle/bladder holds,
  "sidedness": "hard" | "soft" — food storage only (canisters are hard, bear bags soft),
  "confidence": "high" | "medium" | "low"
}

Weights are in grams: the manufacturer's listed weight for the item as sold (not a stripped
"minimum trail weight"). Leave out any field you can't find rather than guessing.
Use "low" confidence if you aren't sure this is the product the person meant.`

function confidenceOf(value: unknown): Confidence {
  return CONFIDENCES.find((c) => c === value) ?? 'low'
}

/** AI pre-fill for a product that isn't in the catalog yet. Unusable output comes back empty, not as an error. */
export async function lookupGearProduct(query: string): Promise<GearLookupResult> {
  const response = await client.messages.create({
    model: LOOKUP_MODEL,
    max_tokens: LOOKUP_MAX_TOKENS,
    tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: LOOKUP_MAX_SEARCHES }],
    system: LOOKUP_SYSTEM_PROMPT,
    messages: [{ role: 'user', content: `Find the specs for: ${query}` }],
  })

  const parsed = extractJsonObject(answerText(response.content))
  if (!parsed) return { product: {}, confidence: 'low' }
  return { product: salvageProductChanges(parsed), confidence: confidenceOf(parsed.confidence) }
}
