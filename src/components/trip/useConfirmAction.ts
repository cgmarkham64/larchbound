import { useState } from 'react'
import { extractApiError } from '../../lib/utils'

/**
 * Runs a ConfirmDialog's action: on success calls onDone, on failure keeps the
 * dialog open with the server's reason (or the fallback) instead of an
 * unhandled rejection.
 */
export function useConfirmAction(action: () => Promise<unknown>, onDone: () => void, fallbackError: string) {
  const [error, setError] = useState<string>()

  async function confirm() {
    setError(undefined)
    try {
      await action()
    } catch (err: unknown) {
      setError(extractApiError(err) ?? fallbackError)
      return
    }
    onDone()
  }

  return { error, confirm }
}
