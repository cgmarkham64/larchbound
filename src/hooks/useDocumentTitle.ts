import { useEffect } from 'react'

const APP_NAME = 'LarchBound'
const SEPARATOR = ' · '

/**
 * Sets the browser tab title, most specific part first so it survives tab
 * truncation: useDocumentTitle('Enchantments', 'Plan') → "Enchantments · Plan · LarchBound".
 * Empty/undefined parts (e.g. a trip still loading) are skipped.
 */
export function useDocumentTitle(...parts: (string | undefined)[]) {
  const title = [...parts.filter(Boolean), APP_NAME].join(SEPARATOR)
  useEffect(() => {
    document.title = title
  }, [title])
}
