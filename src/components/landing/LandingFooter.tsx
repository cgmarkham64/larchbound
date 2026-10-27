import { Link } from '@tanstack/react-router'
import { LakeSvg } from '../layout/Scenery'
import { useIsSignedIn } from '../../hooks/useIsSignedIn'

const FOOTER_LINK = 'text-text-mid no-underline p-3 hover:text-text transition-colors'

/** The AuthLayout lake (reflecting LandingHero's ranges) over a one-line footer. */
export function LandingFooter() {
  const signedIn = useIsSignedIn()
  return (
    <footer className="mt-24">
      <div className="auth-footer">
        <LakeSvg />
      </div>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-2 pb-10 flex flex-wrap items-center justify-between gap-4 text-body-sm text-text-dim">
        <span>
          <span className="font-brand font-extrabold text-text">LarchBound</span> · © {new Date().getFullYear()} · Made for the backcountry
        </span>
        <nav aria-label="Footer" className="flex flex-wrap gap-1">
          {signedIn ? (
            <Link to="/trips" className={FOOTER_LINK}>Your trips</Link>
          ) : (
            <>
              <Link to="/login" className={FOOTER_LINK}>Sign in</Link>
              <Link to="/register" className={FOOTER_LINK}>Join the beta</Link>
            </>
          )}
        </nav>
      </div>
    </footer>
  )
}
