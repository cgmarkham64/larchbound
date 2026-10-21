import { Link } from '@tanstack/react-router'
import { AuthLayout } from '../components/layout/AuthLayout'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

/** Router-wide 404 — shares the login scenery so a bad link still lands somewhere on-brand. */
export function NotFoundPage() {
  useDocumentTitle('Page not found')

  return (
    <AuthLayout>
      <div className="w-full max-w-sm">
        <div className="bg-surface border border-border rounded-lg p-6 flex flex-col gap-4">
          <span className="font-mono text-label tracking-widest uppercase text-text-dim">404</span>
          <h1 className="font-heading text-lg font-bold tracking-wide text-text">Off trail</h1>
          <p className="text-body-sm text-text-mid">
            There's no page at this address. The link may be mistyped or out of date.
          </p>
          <Link
            to="/"
            className="mt-1 bg-amber text-bg font-heading font-bold text-sm tracking-widest uppercase py-2 rounded-[5px] text-center hover:opacity-90 transition-opacity"
          >
            Back to trips
          </Link>
        </div>
      </div>
    </AuthLayout>
  )
}
