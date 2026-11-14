import Anthropic from '@anthropic-ai/sdk'
import { answerText, extractJsonObject, webSources, type WebSource } from '../utils/aiResponse'
import { salvageProductChanges, type ProductChanges } from '../utils/gearProductInput'
import { AI_CONFIDENCES, GEAR_CATEGORIES, type AiConfidence } from '../utils/gearConstants'
import { logger } from '../utils/logger'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

// Same model and search budget as the permit lookup.
const LOOKUP_MODEL = 'claude-sonnet-4-6'
const LOOKUP_MAX_TOKENS = 1024
const LOOKUP_MAX_SEARCHES = 3

export interface GearLookupResult {
  /** A pre-fill for the add-gear form — the person checks it before anything is saved. */
  product: ProductChanges
  confidence: AiConfidence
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

function confidenceOf(value: unknown): AiConfidence {
  return AI_CONFIDENCES.find((c) => c === value) ?? 'low'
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

// ─── Admin catalog check ──────────────────────────────────────────────────────

// The current Sonnet, chosen over Opus for cost: the check mostly finds the maker's page and reads
// numbers off it, and every change it suggests waits for an admin to apply it.
const CHECK_MODEL = 'claude-sonnet-5-5'
// Thinking shares max_tokens with the answer, so this leaves it room.
const CHECK_MAX_TOKENS = 16_000
const CHECK_EFFORT = 'medium'
const CHECK_MAX_SEARCHES = 4
const CHECK_MAX_SOURCES = 5
// Sonnet 5.5 takes only the 'default' fallback form, and only on the Claude API (not Bedrock or Vertex).
const FALLBACK_BETA = 'server-side-fallback-2026-07-01'

const CHECK_SYSTEM_PROMPT = `You check one product in a hiking app's shared gear catalog against its manufacturer's specs.
Find the manufacturer's own product page for the exact product named; use a retailer only when the manufacturer lists nothing.

Respond with ONLY a JSON object, no prose:
{
  "link": "the manufacturer's product page URL",
  "weightGrams": number — only when the product comes in one size,
  "variants": [{ "label": "size name", "weightGrams": number }] — one per size the manufacturer lists; when the catalog's
    size names are given, use those names for the sizes they match,
  "volumeL": number — packs and food storage only, or how much a water bottle/bladder holds,
  "sidedness": "hard" | "soft" — food storage only (canisters are hard, bear bags soft),
  "confidence": "high" | "medium" | "low"
}

Weights are in grams: the manufacturer's listed weight for the item as sold (not a stripped
"minimum trail weight"). Leave out any field you can't find rather than guessing.
Use "low" confidence if you can't find this exact product, or aren't sure the page is the same model.`

/** The product being checked, as the catalog has it. */
export interface CheckTarget {
  brand: string
  name: string
  category: string
  sizeLabels: string[]
}

export interface GearCheckResult {
  /** The manufacturer's specs, validated field by field — anything unusable is left out. */
  found: ProductChanges
  confidence: AiConfidence
  sources: WebSource[]
}

function checkRequest({ brand, name, category, sizeLabels }: CheckTarget): string {
  const sizes = sizeLabels.length ? `\nThe catalog lists these sizes: ${sizeLabels.join(', ')}.` : ''
  return `Check the specs for: ${brand} ${name} (category: ${category}).${sizes}`
}

type CheckMessage = Anthropic.Beta.BetaMessage

// A long web search can pause the turn (stop_reason "pause_turn"); it's resumed this many times.
const CHECK_MAX_CONTINUATIONS = 2

function requestCheck(messages: Anthropic.Beta.BetaMessageParam[]): Promise<CheckMessage> {
  return client.beta.messages.create({
    model: CHECK_MODEL,
    max_tokens: CHECK_MAX_TOKENS,
    betas: [FALLBACK_BETA],
    fallbacks: 'default',
    output_config: { effort: CHECK_EFFORT },
    tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: CHECK_MAX_SEARCHES }],
    system: CHECK_SYSTEM_PROMPT,
    messages,
  })
}

/** What a call cost — tokens and searches, per model — readable in the logs. */
function logUsage(response: CheckMessage): void {
  const { input_tokens, output_tokens, cache_read_input_tokens, server_tool_use } = response.usage
  logger.info({
    model: response.model, stopReason: response.stop_reason, inputTokens: input_tokens, outputTokens: output_tokens,
    cacheReadTokens: cache_read_input_tokens, webSearches: server_tool_use?.web_search_requests ?? 0,
  }, 'Gear AI check usage')
}

/** Every response of the check, resuming a paused turn by sending its content back unchanged. */
async function runCheck(request: string): Promise<CheckMessage[]> {
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: request }]
  const responses = [await requestCheck(messages)]
  logUsage(responses[0])
  for (let i = 0; responses[i].stop_reason === 'pause_turn' && i < CHECK_MAX_CONTINUATIONS; i++) {
    messages.push({ role: 'assistant', content: responses[i].content })
    responses.push(await requestCheck(messages))
    logUsage(responses[i + 1])
  }
  return responses
}

/**
 * Looks a catalog product up on the maker's site for an admin. A refusal, a cut-off answer or
 * unusable output comes back as a low-confidence empty result, not an error.
 */
export async function checkGearProduct(target: CheckTarget): Promise<GearCheckResult> {
  const responses = await runCheck(checkRequest(target))
  const last = responses[responses.length - 1]
  const sources = webSources(responses.flatMap((r) => r.content), CHECK_MAX_SOURCES)
  const parsed = last.stop_reason === 'end_turn' ? extractJsonObject(answerText(last.content)) : null
  if (!parsed) return { found: {}, confidence: 'low', sources }
  return { found: salvageProductChanges(parsed), confidence: confidenceOf(parsed.confidence), sources }
}
