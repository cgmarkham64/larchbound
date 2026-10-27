import type { ReactNode } from 'react'
import { IconRail } from './IconRail'

/** Nav rail + page content — the signed-in app frame, shared by the authenticated layout and the landing page. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full overflow-hidden">
      <IconRail />
      {children}
    </div>
  )
}
