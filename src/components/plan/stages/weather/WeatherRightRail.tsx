import { WeatherChecklistPanel } from './WeatherChecklistPanel'
import { WeatherReminderBanner } from './WeatherReminderBanner'

type ChecklistRow = { text: string; done: boolean }

type WeatherRightRailProps = {
  checklist: ChecklistRow[]
  inWindow: boolean
  startDate: string
  forecastChecked: boolean
}

export function WeatherRightRail({ checklist, inWindow, startDate, forecastChecked }: WeatherRightRailProps) {
  return (
    <aside className="flex flex-col gap-3.5">
      <WeatherChecklistPanel checklist={checklist} inWindow={inWindow} startDate={startDate} />
      {forecastChecked && <WeatherReminderBanner />}
    </aside>
  )
}
