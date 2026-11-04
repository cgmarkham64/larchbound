import { IconAlertTriangle } from '../../../icons'
import type { RiskStyle } from './weatherStage.types'

const ICON_SIZE = 12

type WeatherGearReviewBannerProps = {
  riskStyle: RiskStyle
}

export function WeatherGearReviewBanner({ riskStyle }: WeatherGearReviewBannerProps) {
  return (
    <div className={`border rounded-lg p-3.5 ${riskStyle.border} ${riskStyle.bg}`}>
      <div className={`flex items-center gap-2 mb-2 ${riskStyle.text}`}>
        <IconAlertTriangle size={ICON_SIZE} className={riskStyle.text} />
        <span className="font-mono text-label tracking-[0.16em] uppercase">Loadout review needed</span>
      </div>
      <p className="text-fine text-text-mid leading-relaxed">
        Conditions flagged for your trip window. Check your gear is ready for these conditions.
      </p>
    </div>
  )
}
