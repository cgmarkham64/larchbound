import { PhotoBackdrop } from '../ui/PhotoBackdrop'
import { BACKDROP_PHOTOS } from '../ui/backdropPhotos'

/**
 * Peaks under cloud behind the trip header, cropped to the summits, with a vignette that darkens
 * toward the bottom where the title sits. The parent (TripHero) is `relative isolate`.
 * Later: the trip's own cover photo (Trip.coverPhotoId), with this as the fallback.
 */
export function TripHeroBackground() {
  return (
    <>
      <PhotoBackdrop
        photo={BACKDROP_PHOTOS.peaksUnderCloud}
        imgClassName="opacity-60 object-[50%_25%]"
        sizes="(min-width: 1024px) 80vw, 100vw"
        eager
      />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-bg/85 via-bg/35 via-40% to-transparent" />
    </>
  )
}
