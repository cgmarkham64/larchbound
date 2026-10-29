// Canned Messages API responses for the AI service tests. Each test file mocks
// '@anthropic-ai/sdk' itself (vi.mock only hoists within the file that calls it):
//
//   const { create } = vi.hoisted(() => ({ create: vi.fn() }))
//   vi.mock('@anthropic-ai/sdk', () => ({ default: class { messages = { create } } }))
//
// so no test can reach the real API.

interface TextBlock { type: 'text'; text: string }
interface ToolBlock { type: 'server_tool_use' | 'web_search_tool_result'; id: string }

/** A response whose content is one text block per argument. */
export function textResponse(...texts: string[]): { content: TextBlock[] } {
  return { content: texts.map((text) => ({ type: 'text', text })) }
}

/** A web-search response: a lead-in text block, the search, then the answer's text blocks. */
export function webSearchResponse(...answer: string[]): { content: Array<TextBlock | ToolBlock> } {
  return {
    content: [
      { type: 'text', text: "I'll search for the current permit requirements." },
      { type: 'server_tool_use', id: 'srvtoolu_1' },
      { type: 'web_search_tool_result', id: 'srvtoolu_1' },
      ...answer.map((text): TextBlock => ({ type: 'text', text })),
    ],
  }
}

/** The text of the user message passed to the last `create` call. */
export function lastUserMessage(create: { mock: { lastCall?: unknown[] } }): string {
  const params = create.mock.lastCall?.[0]
  if (typeof params !== 'object' || params === null || !('messages' in params) || !Array.isArray(params.messages)) {
    throw new Error('create was not called with a messages array')
  }
  const content: unknown = params.messages[0]?.content
  return typeof content === 'string' ? content : JSON.stringify(content)
}
