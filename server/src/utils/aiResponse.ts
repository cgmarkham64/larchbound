import type Anthropic from '@anthropic-ai/sdk'
import { isPlainObject } from './isPlainObject'

type ResponseBlock = Anthropic.Messages.ContentBlock

/**
 * The model's final answer: every text block after its last web search, joined.
 * Cited spans come back as separate text blocks, so one block alone can be a
 * fragment of the JSON.
 */
export function answerText(content: ResponseBlock[]): string {
  const lastSearch = content.reduce((last, b, i) => (b.type === 'web_search_tool_result' ? i : last), -1)
  return content
    .slice(lastSearch + 1)
    .flatMap(b => (b.type === 'text' ? [b.text] : []))
    .join('')
}

/** The first JSON object in a model's answer, markdown fences and prose around it ignored. */
export function extractJsonObject(raw: string): Record<string, unknown> | null {
  // Strip any markdown fences that wrap the whole response
  const stripped = raw.replace(/```(?:json)?\s*/gi, '').replace(/```/g, '').trim()
  // Try the full stripped string first, then scan for the first {...} block
  const candidates = [stripped, (stripped.match(/\{[\s\S]*\}/) ?? [])[0] ?? '']
  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate)
      if (isPlainObject(parsed)) return parsed
    } catch { /* try next */ }
  }
  return null
}
