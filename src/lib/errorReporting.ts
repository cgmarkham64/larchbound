import type { ErrorInfo } from 'react'
import { api } from './api'

type ClientErrorKind = 'render' | 'uncaught' | 'unhandledrejection'

// A render loop or a failing poll can throw the same error dozens of times;
// one report per distinct message, and a hard cap per page load, is plenty.
const MAX_REPORTS_PER_PAGE_LOAD = 10
const reportedMessages = new Set<string>()

function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value))
}

/**
 * Sends a browser-side crash to POST /api/client-errors, where it's logged at
 * error level and trips the same CloudWatch alarm as server errors.
 * Fire-and-forget: a failed report is swallowed so it can't cause another one.
 */
export function reportClientError(kind: ClientErrorKind, value: unknown, componentStack?: string) {
  const error = toError(value)
  if (reportedMessages.has(error.message) || reportedMessages.size >= MAX_REPORTS_PER_PAGE_LOAD) return
  reportedMessages.add(error.message)

  api
    .post('/api/client-errors', {
      kind,
      message: error.message,
      stack: error.stack,
      componentStack,
      url: window.location.pathname + window.location.search,
    })
    .catch(() => {})
}

/** Errors thrown outside React rendering: event handlers, timers, stray promises. */
export function installGlobalErrorHandlers() {
  window.addEventListener('error', (event) => reportClientError('uncaught', event.error ?? event.message))
  window.addEventListener('unhandledrejection', (event) => reportClientError('unhandledrejection', event.reason))
}

// Passed to createRoot. Supplying these replaces React's default console
// logging, so log here too to keep errors visible in devtools.
function onReactError(kind: ClientErrorKind) {
  return (error: unknown, info: ErrorInfo) => {
    console.error(error)
    reportClientError(kind, error, info.componentStack ?? undefined)
  }
}

/** Render errors: caught = shown by a boundary (TanStack Router's error page); uncaught = blank screen. */
export const reactRootErrorOptions = {
  onCaughtError: onReactError('render'),
  onUncaughtError: onReactError('uncaught'),
}
