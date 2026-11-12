import type { PlanWeatherData, StageBodyProps } from '../../types'
import { IconAlertTriangle, IconCheck, ICON_LG } from '../../../icons'
import { JumpChip } from '../../JumpChip'
import { isGearReviewNeeded, RISK_STYLE } from '../weather/weatherStage.helpers'
import { conditionsCopy } from './conditionsBanner.helpers'

interface Props {
  risk: PlanWeatherData['departureRisk'] | undefined
  factors: PlanWeatherData['departureFactors']
  gearAdjusted: boolean
  onJump: StageBodyProps['onJump']
}

const DONE_STYLE = { border: 'border-pine-border', bg: 'bg-pine-dim', text: 'text-pine' }

/** On a moderate- or high-risk departure, a nudge to check the pack against what Weather flagged; ticked off in the rail's checklist. */
export function ConditionsBanner({ risk, factors, gearAdjusted, onJump }: Props) {
  if (!risk || !isGearReviewNeeded(risk)) return null
  const style = gearAdjusted ? DONE_STYLE : RISK_STYLE[risk]
  const { headline, detail } = conditionsCopy(risk, factors, gearAdjusted)
  return (
    <div role="status" className={`flex gap-3 items-center px-3.5 py-3 rounded-md border flex-wrap ${style.border} ${style.bg}`}>
      <span className={style.text}>{gearAdjusted ? <IconCheck size={ICON_LG} /> : <IconAlertTriangle size={ICON_LG} />}</span>
      <span className="flex-[1_1_280px] text-body-sm">
        {headline}{detail && <> <span className="text-text-mid">{detail}</span></>}
      </span>
      <JumpChip to="weather" onJump={onJump}>Weather</JumpChip>
    </div>
  )
}
