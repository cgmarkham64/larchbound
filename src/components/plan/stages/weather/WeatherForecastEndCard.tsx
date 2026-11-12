import { fmtShortDate } from './weatherStage.helpers'

/** After the last forecast day, when the trip runs past it — so a long trip doesn't look covered when it isn't. */
export function WeatherForecastEndCard({ lastDate }: { lastDate: string }) {
  return (
    <div className="w-36 shrink-0 snap-start rounded-lg border border-dashed border-border-mid p-2.5 flex flex-col justify-center gap-1.5">
      <p className="font-mono text-label text-text-mid leading-snug">No forecast past {fmtShortDate(lastDate)} yet.</p>
      <p className="font-mono text-label text-text-dim leading-snug">Check back closer to the date.</p>
    </div>
  )
}
