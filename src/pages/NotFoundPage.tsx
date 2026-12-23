import { Link } from '@tanstack/react-router'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { Wordmark } from '../components/ui/Wordmark'
import { PhotoBackdrop } from '../components/ui/PhotoBackdrop'
import { BACKDROP_FADE, BACKDROP_PHOTOS } from '../components/ui/backdropPhotos'

/**
 * Router-wide 404: a hiker heading into a dark forest. From md up the card sits in a left-hand
 * column so the hiker stays in view beside it. #root doesn't scroll, so this is its own scroll container.
 */
export function NotFoundPage() {
  useDocumentTitle('Page not found')

  return (
    <div className="relative isolate h-full min-h-dvh overflow-y-auto bg-bg flex flex-col items-center justify-center gap-8 px-6 py-10 md:items-start md:pl-[8vw]">
      <PhotoBackdrop
        photo={BACKDROP_PHOTOS.forestTrail}
        className={`inset-0 ${BACKDROP_FADE.oval}`}
        imgClassName="opacity-65 object-[50%_50%]"
        eager
      />
      <Link to="/" aria-label="LarchBound home" className="no-underline">
        <Wordmark className="text-h1" />
      </Link>
      <div className="w-full max-w-sm bg-surface/90 border border-border rounded-lg p-6 flex flex-col gap-4 backdrop-blur-sm">
        <span className="font-mono text-label tracking-widest uppercase text-text-dim">404</span>
        <h1 className="font-heading text-sub font-bold tracking-wide text-text">Off trail</h1>
        <p className="text-body-sm text-text-mid">
          There's no page at this address. The link may be mistyped or out of date.
        </p>
        {/* "/" sends signed-in users on to /trips and shows everyone else the landing page */}
        <Link to="/" className="btn btn-primary mt-1 justify-center">
          Back to the trailhead
        </Link>
      </div>
    </div>
  )
}
