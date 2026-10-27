import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { getRegistrationStatus } from '../../lib/auth'
import { LOCAL_AUTH } from '../../lib/keycloak'
import { useIsSignedIn } from '../../hooks/useIsSignedIn'
import { Wordmark } from '../ui/Wordmark'
import { MountainsSvg } from '../layout/Scenery'
import { CTA_PRIMARY, CTA_SECONDARY, EYEBROW } from './landing.constants'

/** Night sky + hero wordmark, headline and beta CTA, ending on the AuthLayout ranges. */
export function LandingHero() {
  const signedIn = useIsSignedIn()
  return (
    <section className="relative bg-(--scene-sky-top) text-center">
      <svg aria-hidden="true" viewBox="0 0 1440 300" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-60">
        <g className="scene-snow">
          <circle cx="120" cy="40" r="1.2" />
          <circle cx="260" cy="90" r="0.9" />
          <circle cx="410" cy="30" r="1" />
          <circle cx="580" cy="70" r="0.8" />
          <circle cx="760" cy="52" r="0.7" />
          <circle cx="900" cy="26" r="1.1" />
          <circle cx="1040" cy="84" r="0.9" />
          <circle cx="1210" cy="44" r="1.2" />
          <circle cx="1350" cy="96" r="0.8" />
          <circle cx="60" cy="120" r="0.8" />
        </g>
      </svg>

      <div className="relative max-w-3xl mx-auto px-4 sm:px-6 pt-28 flex flex-col items-center gap-5.5">
        <Wordmark variant="hero" className="text-[clamp(44px,8vw,76px)] leading-none" />
        <h1 className="m-0 font-heading font-bold text-h1 sm:text-[40px] leading-tight tracking-tight text-text">
          Plan the trip. Pack the bag.<br />Remember the miles.
        </h1>
        <p className="m-0 max-w-xl text-body-lg leading-relaxed text-text-mid">
          A backcountry trip planner and logbook. Route, weather, permits, food and gear in one guided plan,
          then a journal for when you're home.
        </p>
        {signedIn ? <SignedInCta /> : <BetaCta />}
      </div>

      {/* Same height as the auth header so LandingFooter's lake reflects these ranges correctly */}
      <div className="auth-header mt-10">
        <MountainsSvg />
      </div>
    </section>
  )
}

function BetaCta() {
  // Keycloak mode has no beta cap endpoint; a failed fetch just hides the count.
  const { data: status } = useQuery({
    queryKey: ['registration-status'],
    queryFn: getRegistrationStatus,
    retry: false,
    enabled: LOCAL_AUTH,
  })

  if (status && !status.open) return <BetaFull />

  return (
    <div className="mt-1.5 flex flex-col items-center gap-3.5">
      <div className="flex flex-wrap justify-center gap-3">
        <Link to="/register" className={CTA_PRIMARY}>Join the beta</Link>
        <Link to="/login" className={CTA_SECONDARY}>Sign in</Link>
      </div>
      {/* Reserve the line so the scene doesn't jump when the count arrives */}
      <p className={`${EYEBROW} text-amber min-h-5`}>
        {status && (status.remaining === 1 ? '1 beta spot left' : `${status.remaining} beta spots left`)}
      </p>
    </div>
  )
}

/** Shown when a signed-in user opens the landing page from the nav-rail logo. */
function SignedInCta() {
  return (
    <div className="mt-1.5">
      <Link to="/trips" className={CTA_PRIMARY}>Back to your trips</Link>
    </div>
  )
}

function BetaFull() {
  return (
    <div className="mt-1.5 max-w-md flex flex-col items-center gap-3 px-5.5 py-4.5 rounded-xl border border-border bg-surface/80">
      <p className={`${EYEBROW} text-text-mid`}>This round of the beta is full</p>
      <p className="m-0 text-body text-text-mid">More spots open with the next round. Check back soon.</p>
      <Link to="/login" className={CTA_SECONDARY}>Sign in</Link>
    </div>
  )
}
