import { useEffect } from 'react'

const APP_NAME = 'LarchBound'
const SEPARATOR = ' · '

/**
 * Sets the browser tab title, most specific part first so it survives tab
 * truncation: useDocumentTitle('Enchantments', 'Plan') → "Enchantments · Plan · LarchBound".
 * Empty/undefined parts (e.g. a trip still loading) are skipped. Resets to the
 * bare app name on unmount so a page that doesn't set a title can't inherit a stale one.
 */
export function useDocumentTitle(...parts: (string | undefined)[]) {
  const title = [...parts.filter(Boolean), APP_NAME].join(SEPARATOR)
  useEffect(() => {
    document.title = title
    return () => { document.title = APP_NAME }
  }, [title])
}
