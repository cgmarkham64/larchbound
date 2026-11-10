import { useState } from 'react'

function readStored<T>(key: string, parse: (raw: string) => T | null): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw == null ? null : parse(raw)
  } catch {
    return null
  }
}

/**
 * useState that remembers a small per-browser preference in localStorage. `parse` turns the
 * stored string back into a value, or null when it's stale or junk (then `fallback` is used).
 */
export function useStoredState<T extends string>(key: string, fallback: T, parse: (raw: string) => T | null): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => readStored(key, parse) ?? fallback)

  const update = (next: T) => {
    setValue(next)
    try { localStorage.setItem(key, next) } catch { /* private mode or quota — just don't remember */ }
  }

  return [value, update]
}
