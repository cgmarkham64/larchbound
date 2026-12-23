import type { BackdropPhoto } from './backdropPhotos'

interface PhotoBackdropProps {
  photo: BackdropPhoto
  /** Brightness and crop, e.g. `opacity-40 object-[50%_30%]` */
  imgClassName?: string
  /** Where the backdrop sits in its parent (default: fills it) and any BACKDROP_FADE mask (from ./backdropPhotos) */
  className?: string
  /** Pin the photo to the viewport while the parent scrolls past (tall sections) */
  sticky?: boolean
  /** Load at once: for a backdrop already on screen when the page opens */
  eager?: boolean
  /** The `sizes` hint: how wide the photo renders, so the browser picks a sensible width */
  sizes?: string
}

const DEFAULT_IMG = 'opacity-30 object-center'

/**
 * A dimmed, decorative photo behind a section. The parent must be `relative isolate` so this can
 * sit at -z-10 beneath its content. Clips with overflow-clip rather than overflow-hidden, which
 * would make it a scroll container and stop `sticky` working.
 */
export function PhotoBackdrop({
  photo, imgClassName = DEFAULT_IMG, className = 'inset-0', sticky = false, eager = false, sizes = '100vw',
}: PhotoBackdropProps) {
  const picture = (
    <picture>
      <source type="image/avif" srcSet={photo.avifSrcSet} sizes={sizes} />
      <img
        src={photo.fallback}
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className={`absolute inset-0 w-full h-full object-cover ${imgClassName}`}
      />
    </picture>
  )

  return (
    <div aria-hidden="true" className={`absolute -z-10 pointer-events-none overflow-clip ${className}`}>
      {sticky ? <div className="sticky top-0 h-lvh overflow-clip">{picture}</div> : picture}
    </div>
  )
}
