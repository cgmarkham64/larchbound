import { useId } from 'react'
import { IconInfo, ICON_SM } from '../icons'

// ⓘ button that reveals a stage description on hover or focus. Tapping focuses
// it on touch devices, so the description is reachable without a mouse.
// The tooltip anchors to the nearest positioned ancestor (the pipeline), so it
// sits centered under the whole row and can never overflow the window edge.
export function StageInfoTip({ label, description }: { label: string; description: string }) {
  const tipId = useId()

  return (
    <span className="inline-flex group/info">
      <button
        type="button"
        aria-label={`About ${label}`}
        aria-describedby={tipId}
        className="inline-flex p-0.5 rounded-full text-text-dim bg-transparent border-none cursor-help hover:text-text focus-visible:text-text"
      >
        <IconInfo size={ICON_SM} />
      </button>
      <span
        id={tipId}
        role="tooltip"
        className="absolute z-20 top-full inset-x-0 mx-auto mt-2 max-w-md px-3 py-2.5 rounded bg-surface-3 border border-border-mid shadow-lg text-caption leading-relaxed text-text-mid text-left font-sans font-normal normal-case tracking-normal invisible opacity-0 transition-opacity group-hover/info:visible group-hover/info:opacity-100 group-focus-within/info:visible group-focus-within/info:opacity-100"
      >
        {description}
      </span>
    </span>
  )
}
