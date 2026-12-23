import { IconLock } from '../../../icons'
import { PhotoBackdrop } from '../../../ui/PhotoBackdrop'
import { BACKDROP_FADE, BACKDROP_PHOTOS } from '../../../ui/backdropPhotos'
import { JournalSection } from '../../../journal/JournalSection'
import type { StageBodyProps } from '../../types'

export function JournalStage({ tripStatus, trip, isOwner }: StageBodyProps) {
  const isLocked = !tripStatus || tripStatus === 'planning' || tripStatus === 'ready'

  if (isLocked) {
    return (
      <div className="relative isolate flex-1 flex items-center justify-center p-8">
        <PhotoBackdrop
          photo={BACKDROP_PHOTOS.mistyPeaks}
          className={`inset-0 ${BACKDROP_FADE.oval}`}
          imgClassName="opacity-45 object-center"
          sizes="(min-width: 1024px) 70vw, 100vw"
        />
        <div className="max-w-[420px] text-center">
          <div className="w-12 h-12 rounded-full bg-surface-2 border border-border flex items-center justify-center mx-auto mb-4 text-text-dim">
            <IconLock />
          </div>
          <h2 className="font-heading text-h2 font-extrabold text-text mb-2">
            Trip hasn't started yet.
          </h2>
          <p className="text-body text-text-mid leading-relaxed">
            The Journal unlocks when your trip moves to{' '}
            <span className="text-pine font-semibold">On Trail</span>.
            Keep planning — it'll be here when you're out there.
          </p>
        </div>
      </div>
    )
  }

  if (!trip) return null

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="px-8 py-6 max-w-3xl">
        <JournalSection trip={trip} readOnly={!isOwner} />
      </div>
    </div>
  )
}