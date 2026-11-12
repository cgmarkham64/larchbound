import { useCallback, useEffect, useRef, useState } from 'react'

// Sub-pixel scroll positions never land exactly on 0 or the end.
const EDGE_SLOP_PX = 2

interface Edges {
  canScrollBack: boolean
  canScrollForward: boolean
}

/** Whether a horizontal scroller has more to show on either side; re-measured on scroll and resize, or when `update` is called. */
export function useScrollEdges<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [edges, setEdges] = useState<Edges>({ canScrollBack: false, canScrollForward: false })

  const update = useCallback(() => {
    const el = ref.current
    if (!el) return
    const next = {
      canScrollBack: el.scrollLeft > EDGE_SLOP_PX,
      canScrollForward: el.scrollLeft + el.clientWidth < el.scrollWidth - EDGE_SLOP_PX,
    }
    setEdges((prev) => (prev.canScrollBack === next.canScrollBack && prev.canScrollForward === next.canScrollForward ? prev : next))
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    el.addEventListener('scroll', update, { passive: true })
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', update)
    }
  }, [update])

  return { ref, update, ...edges }
}
