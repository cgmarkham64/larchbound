/**
 * The app's background photos. Each is a set of AVIF widths plus one JPEG fallback, made from the
 * builder's originals (kept out of git): metadata stripped, and every AVIF has even pixel dimensions
 * because Chromium decodes an odd-height AVIF as solid black, hence the odd widths 1216 and 1190.
 */
import trailHikers1200 from '../../assets/photos/trail-hikers-1200.avif'
import trailHikers1920 from '../../assets/photos/trail-hikers-1920.avif'
import trailHikers2560 from '../../assets/photos/trail-hikers-2560.avif'
import trailHikersJpg from '../../assets/photos/trail-hikers-1600.jpg'
import peaksUnderCloud1216 from '../../assets/photos/peaks-under-cloud-1216.avif'
import peaksUnderCloud1920 from '../../assets/photos/peaks-under-cloud-1920.avif'
import peaksUnderCloudJpg from '../../assets/photos/peaks-under-cloud-1600.jpg'
import hikerOverlook1200 from '../../assets/photos/hiker-overlook-1200.avif'
import hikerOverlook1920 from '../../assets/photos/hiker-overlook-1920.avif'
import hikerOverlookJpg from '../../assets/photos/hiker-overlook-1600.jpg'
import meadowTrack1200 from '../../assets/photos/meadow-track-1200.avif'
import meadowTrack1920 from '../../assets/photos/meadow-track-1920.avif'
import meadowTrackJpg from '../../assets/photos/meadow-track-1600.jpg'
import mistyPeaks1200 from '../../assets/photos/misty-peaks-1200.avif'
import mistyPeaks1920 from '../../assets/photos/misty-peaks-1920.avif'
import mistyPeaksJpg from '../../assets/photos/misty-peaks-1600.jpg'
import forestTrail1190 from '../../assets/photos/forest-trail-1190.avif'
import forestTrail1920 from '../../assets/photos/forest-trail-1920.avif'
import forestTrailJpg from '../../assets/photos/forest-trail-1600.jpg'

/** Edge fades, as mask utilities: the photo dissolves into whatever is behind it. */
export const BACKDROP_FADE = {
  /** Fade out toward the bottom edge only (headers) */
  bottom: '[mask-image:linear-gradient(to_bottom,black_60%,transparent)]',
  /** A soft oval reaching the corners: mostly the corners and edges fade (empty states) */
  oval: '[mask-image:radial-gradient(farthest-corner,black_50%,transparent)]',
  /** Fixed-length fades on a section several screens tall: a long fade in (to blend with the
   *  landing hero's ranges above it) and a shorter fade out before the next section */
  tallSection: '[mask-image:linear-gradient(to_bottom,transparent,black_320px,black_calc(100%-200px),transparent)]',
} as const

export interface BackdropPhoto {
  /** AVIF `srcset` with width descriptors */
  avifSrcSet: string
  /** JPEG for browsers without AVIF */
  fallback: string
}

export const BACKDROP_PHOTOS = {
  /** Two hikers and a dog heading for the peaks (landing page features) */
  trailHikers: {
    avifSrcSet: `${trailHikers1200} 1200w, ${trailHikers1920} 1920w, ${trailHikers2560} 2560w`,
    fallback: trailHikersJpg,
  },
  /** Two snow-capped peaks under heavy cloud, forest below (completed trip header) */
  peaksUnderCloud: {
    avifSrcSet: `${peaksUnderCloud1216} 1216w, ${peaksUnderCloud1920} 1920w`,
    fallback: peaksUnderCloudJpg,
  },
  /** A hiker on a rocky ledge looking out at a snowy range (Trips empty state) */
  hikerOverlook: {
    avifSrcSet: `${hikerOverlook1200} 1200w, ${hikerOverlook1920} 1920w`,
    fallback: hikerOverlookJpg,
  },
  /** A dirt track winding across a meadow toward far ridges (plan overview) */
  meadowTrack: {
    avifSrcSet: `${meadowTrack1200} 1200w, ${meadowTrack1920} 1920w`,
    fallback: meadowTrackJpg,
  },
  /** Misty black-and-white peaks over pines (locked Journal stage) */
  mistyPeaks: {
    avifSrcSet: `${mistyPeaks1200} 1200w, ${mistyPeaks1920} 1920w`,
    fallback: mistyPeaksJpg,
  },
  /** A hiker heading into a dark forest (404) */
  forestTrail: {
    avifSrcSet: `${forestTrail1190} 1190w, ${forestTrail1920} 1920w`,
    fallback: forestTrailJpg,
  },
} satisfies Record<string, BackdropPhoto>
