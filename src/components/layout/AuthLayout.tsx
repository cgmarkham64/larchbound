import type { ReactNode } from 'react'
import { Wordmark } from '../ui/Wordmark'
import { LakeSvg, MountainsSvg } from './Scenery'

interface AuthLayoutProps {
  children: ReactNode
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="auth-shell">
      <header className="auth-header">
        <MountainsSvg />
        <div className="auth-brand">
          <Wordmark variant="hero" className="auth-brand-text" />
        </div>
      </header>
      <main className="auth-main">{children}</main>
      <footer className="auth-footer">
        <LakeSvg />
      </footer>
    </div>
  )
}
