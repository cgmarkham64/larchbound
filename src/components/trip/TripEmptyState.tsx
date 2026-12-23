import { PhotoBackdrop } from '../ui/PhotoBackdrop'
import { BACKDROP_FADE, BACKDROP_PHOTOS } from '../ui/backdropPhotos'

export function TripEmptyState({ onNew }: { onNew: () => void }) {
  return (
    <div className="empty-state relative isolate">
      <PhotoBackdrop
        photo={BACKDROP_PHOTOS.hikerOverlook}
        className={`inset-0 ${BACKDROP_FADE.oval}`}
        imgClassName="opacity-45 object-[85%_45%]"
        sizes="(min-width: 1024px) 80vw, 100vw"
        eager
      />
      <div className="empty-state__icon">⛰</div>
      <h2 className="empty-state__title">No trip selected</h2>
      <p className="empty-state__body">
        Pick a trip from the sidebar, or start planning a new one.
      </p>
      <button onClick={onNew} className="btn btn-primary">
        + New trip
      </button>
    </div>
  )
}
