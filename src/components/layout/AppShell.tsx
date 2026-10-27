import type { ReactNode } from 'react'
import { IconRail } from './IconRail'

/**
 * Nav rail + page content — the signed-in app frame, shared by the authenticated layout and the
 * landing page. `rail={false}` keeps the same tree without the rail, so toggling it doesn't remount
 * the content.
 */
export function AppShell({ children, rail = true }: { children: ReactNode; rail?: boolean }) {
  return (
    <div className="flex h-full overflow-hidden">
      {rail && <IconRail />}
      {children}
    </div>
  )
}
