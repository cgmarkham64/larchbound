import { useEffect, useRef } from 'react'
import type { StageBodyProps } from './types'

/**
 * Tells the wizard a stage's done/total whenever either number changes. The
 * callback is read through a ref, so a new one each render doesn't re-report.
 */
export function useReportProgress(done: number, total: number, onProgress: StageBodyProps['onProgress']) {
  const onProgressRef = useRef(onProgress)
  useEffect(() => { onProgressRef.current = onProgress })
  useEffect(() => { onProgressRef.current?.(done, total) }, [done, total])
}
