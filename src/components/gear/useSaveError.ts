import { useState } from 'react'
import { extractApiError } from '../../lib/utils'

export const SAVE_FAILED = 'Saving failed — try again.'

/** A dialog's error message, and a runner that turns a failed request into one. */
export function useSaveError() {
  const [error, setError] = useState<string | null>(null)

  /** Runs `task`; on failure shows the server's reason, else `fallback`. Resolves false if it failed. */
  async function run(task: () => Promise<void>, fallback = SAVE_FAILED): Promise<boolean> {
    setError(null)
    try {
      await task()
      return true
    } catch (err) {
      setError(extractApiError(err) ?? fallback)
      return false
    }
  }

  return { error, setError, run }
}
