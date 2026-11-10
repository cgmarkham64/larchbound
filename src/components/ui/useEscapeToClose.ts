import { useEffect, useRef } from 'react'

// Open dialogs, oldest first. Escape closes only the newest, so a confirm
// opened over another dialog closes without taking that one with it.
const openDialogs: symbol[] = []

/** Closes the dialog on Escape while it's the topmost one open. No-op without `onClose` (a dialog that mustn't close now). */
export function useEscapeToClose(onClose: (() => void) | undefined) {
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose })

  useEffect(() => {
    const id = Symbol('dialog')
    openDialogs.push(id)
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape' || openDialogs[openDialogs.length - 1] !== id || !onCloseRef.current) return
      e.preventDefault()
      onCloseRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      openDialogs.splice(openDialogs.indexOf(id), 1)
    }
  }, [])
}
