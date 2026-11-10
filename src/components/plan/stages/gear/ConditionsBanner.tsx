import type { PlanWeatherData, StageBodyProps } from '../../types'
import { IconAlertTriangle, ICON_LG } from '../../../icons'
import { JumpChip } from '../../JumpChip'
import { isGearReviewNeeded, RISK_STYLE } from '../weather/weatherStage.helpers'

interface Props {
  risk: PlanWeatherData['departureRisk'] | undefined
  gearAdjusted: boolean
  /** Omitted for viewers: the tick is shared by the party. */
  onToggle?: () => void
  onJump: StageBodyProps['onJump']
}

/** On a moderate- or high-risk departure, a nudge to check the pack against the forecast — and the tick that says it's done. */
export function ConditionsBanner({ risk, gearAdjusted, onToggle, onJump }: Props) {
  if (!risk || !isGearReviewNeeded(risk)) return null
  const style = RISK_STYLE[risk]
  return (
    <div role="status" className={`flex gap-3 items-center px-3.5 py-3 rounded-md border flex-wrap ${style.border} ${style.bg}`}>
      <IconAlertTriangle size={ICON_LG} className={style.text} />
      <span className="flex-[1_1_280px] text-body-sm">
        {style.label} for your departure. <span className="text-text-mid">Check your insulation, rain gear and traction.</span>
      </span>
      <JumpChip to="weather" onJump={onJump}>Weather</JumpChip>
      <label className="inline-flex items-center gap-2 text-body-sm cursor-pointer has-disabled:cursor-default">
        <input type="checkbox" checked={gearAdjusted} disabled={!onToggle} onChange={() => onToggle?.()} className="w-[18px] h-[18px] accent-amber" />
        Gear adjusted
      </label>
    </div>
  )
}
