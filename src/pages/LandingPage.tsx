import { Link } from '@tanstack/react-router'
import { LandingHero } from '../components/landing/LandingHero'
import { FeatureRow } from '../components/landing/FeatureRow'
import { LandingAbout } from '../components/landing/LandingAbout'
import { LandingFooter } from '../components/landing/LandingFooter'
import { PhotoBackdrop } from '../components/ui/PhotoBackdrop'
import { BACKDROP_FADE, BACKDROP_PHOTOS } from '../components/ui/backdropPhotos'
import { EYEBROW, FAQ, FEATURES } from '../components/landing/landing.constants'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useIsSignedIn } from '../hooks/useIsSignedIn'
import { AppShell } from '../components/layout/AppShell'

const NAV_LINK = 'text-text-mid no-underline text-body-sm p-3 hover:text-text transition-colors'

/**
 * Public page at the bare domain. Signed-in users are redirected to /trips unless they came via
 * the nav-rail logo, in which case the page sits inside the app frame (nav rail) and the sign-in
 * CTAs become a way back into the app.
 * #root doesn't scroll, so this is its own scroll container; `auth-shell` supplies the
 * --auth-header-h that the hero ranges and footer lake are sized from. It's also a flex column,
 * so centred (mx-auto) sections need `w-full` or they shrink to their content.
 */
export function LandingPage() {
  const signedIn = useIsSignedIn()
  return <AppShell rail={signedIn}><LandingContent signedIn={signedIn} /></AppShell>
}

function LandingContent({ signedIn }: { signedIn: boolean }) {
  useDocumentTitle()

  return (
    <div className="auth-shell relative flex-1 min-w-0 h-full overflow-y-auto scroll-smooth bg-bg text-text">
      <nav aria-label="Primary" className="absolute top-0 inset-x-0 z-10 max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap justify-end items-center gap-2">
        <a href="#features" className={NAV_LINK}>How it works</a>
        <a href="#faq" className={NAV_LINK}>FAQ</a>
        <Link to={signedIn ? '/trips' : '/login'} className="text-text no-underline text-body-sm font-semibold px-4 py-2.5 rounded-lg border border-border-mid hover:border-text-dim transition-colors">
          {signedIn ? 'Your trips' : 'Sign in'}
        </Link>
      </nav>

      <LandingHero signedIn={signedIn} />

      <section id="features" className="relative isolate w-full pt-18 pb-12 scroll-mt-6">
        {/* Pinned to the viewport: the section is several screens tall, so the rows scroll over the photo */}
        <PhotoBackdrop
          photo={BACKDROP_PHOTOS.trailHikers}
          className={`inset-0 ${BACKDROP_FADE.tallSection}`}
          imgClassName="opacity-30 object-[50%_40%]"
          sticky
        />
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 flex flex-col gap-24">
          <div className="flex flex-col items-center gap-3 text-center">
            <p className={`${EYEBROW} text-text-dim`}>Plan → Pack → Go → Remember</p>
            <h2 className="m-0 font-heading font-bold text-h1 text-text">The whole trip, start to finish</h2>
          </div>
          {FEATURES.map((feature, i) => <FeatureRow key={feature.scene} feature={feature} flip={i % 2 === 1} />)}
        </div>
      </section>

      <LandingAbout />

      <section id="faq" className="w-full max-w-3xl mx-auto px-4 sm:px-6 pt-24 flex flex-col gap-6 scroll-mt-6">
        <h2 className="m-0 font-heading font-bold text-h1 text-center text-text">Questions</h2>
        <div className="flex flex-col border-t border-border">
          {FAQ.map(({ question, answer }, i) => (
            <details key={question} open={i === 0} className="border-b border-border px-1 py-4.5">
              <summary className="cursor-pointer text-body-lg font-semibold text-text hover:text-amber transition-colors">
                {question}
              </summary>
              <p className="mt-3 mb-0 text-body leading-relaxed text-text-mid">{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <LandingFooter signedIn={signedIn} />
    </div>
  )
}
