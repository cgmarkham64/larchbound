import trailPhoto1200 from '../../assets/photos/trail-hikers-1200.avif'
import trailPhoto1920 from '../../assets/photos/trail-hikers-1920.avif'
import trailPhoto2560 from '../../assets/photos/trail-hikers-2560.avif'
import trailPhotoFallback from '../../assets/photos/trail-hikers-1600.jpg'

const TRAIL_PHOTO_SRCSET = `${trailPhoto1200} 1200w, ${trailPhoto1920} 1920w, ${trailPhoto2560} 2560w`

/** Fades the backdrop in under the hero ranges (longer, to blend with them) and out before the next section. */
const EDGE_FADE_MASK =
  '[mask-image:linear-gradient(to_bottom,transparent,black_320px,black_calc(100%-200px),transparent)]'

/**
 * Faded trail photo (two hikers and a dog heading for the peaks) behind the Plan → Pack → Go → Remember
 * section. The section is several screens tall, so rather than stretch one photo over all of it, the
 * photo is pinned to the viewport (sticky) and the rows scroll over it. Decorative, so hidden from
 * assistive tech. The parent section must be `relative isolate` so this can sit at -z-10 behind it.
 */
export function FeaturesBackdrop() {
  return (
    <div aria-hidden="true" className={`absolute inset-0 -z-10 pointer-events-none ${EDGE_FADE_MASK}`}>
      <div className="sticky top-0 h-lvh overflow-hidden">
        <picture>
          <source type="image/avif" srcSet={TRAIL_PHOTO_SRCSET} sizes="100vw" />
          <img
            src={trailPhotoFallback}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-[50%_40%] opacity-30"
          />
        </picture>
      </div>
    </div>
  )
}
