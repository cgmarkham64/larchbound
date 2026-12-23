import { IconCheck, ICON_MD } from '../icons'
import { FeatureScene } from './FeatureScene'
import { EYEBROW, type Feature } from './landing.constants'

/** One Plan → Pack → Go → Remember row; `flip` puts the illustration on the right. */
export function FeatureRow({ feature, flip }: { feature: Feature; flip: boolean }) {
  return (
    <article className={`flex flex-col items-center gap-12 md:flex-row ${flip ? 'md:flex-row-reverse' : ''}`}>
      <div className="w-full md:flex-[1.15] min-w-0 rounded-2xl overflow-hidden border border-border shadow-2xl shadow-black/40">
        <FeatureScene kind={feature.scene} />
      </div>
      <div className="w-full md:flex-1 min-w-0 flex flex-col gap-4">
        <p className={`${EYEBROW} text-amber`}>{feature.step}</p>
        <h3 className="m-0 font-heading font-bold text-h1 leading-tight text-text">{feature.title}</h3>
        <p className="m-0 text-body-lg leading-relaxed text-text-mid">{feature.body}</p>
        <ul className="m-0 p-0 list-none flex flex-col gap-2.5 text-body text-text">
          {feature.bullets.map((bullet) => (
            <li key={bullet} className="flex gap-2.5">
              <span className="text-pine mt-1 shrink-0" aria-hidden="true"><IconCheck size={ICON_MD} /></span>
              {bullet}
            </li>
          ))}
        </ul>
      </div>
    </article>
  )
}
