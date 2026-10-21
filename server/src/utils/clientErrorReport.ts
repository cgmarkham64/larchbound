const MAX_MESSAGE_LENGTH = 500
const MAX_STACK_LENGTH = 4000
const MAX_URL_LENGTH = 500

export const CLIENT_ERROR_KINDS = ['render', 'uncaught', 'unhandledrejection'] as const
type ClientErrorKind = (typeof CLIENT_ERROR_KINDS)[number]

export interface ClientErrorReport {
  kind: ClientErrorKind
  message: string
  url: string
  stack?: string
  componentStack?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isKind(value: unknown): value is ClientErrorKind {
  return CLIENT_ERROR_KINDS.some((kind) => kind === value)
}

function clip(value: unknown, max: number): string | undefined {
  return typeof value === 'string' ? value.slice(0, max) : undefined
}

// The endpoint is public, so treat the body as hostile: require the shape,
// truncate every string, and drop anything else the client sent.
export function parseClientErrorReport(body: unknown): ClientErrorReport | null {
  if (!isRecord(body) || !isKind(body.kind) || typeof body.message !== 'string') return null
  return {
    kind: body.kind,
    message: body.message.slice(0, MAX_MESSAGE_LENGTH),
    url: clip(body.url, MAX_URL_LENGTH) ?? '',
    stack: clip(body.stack, MAX_STACK_LENGTH),
    componentStack: clip(body.componentStack, MAX_STACK_LENGTH),
  }
}
