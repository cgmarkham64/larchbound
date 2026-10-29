import { localIsoDate } from '../src/lib/dates'

/** `yyyy-mm-dd` for the local calendar day `offsetDays` from today, as a date input wants it. */
export function isoDateFromToday(offsetDays: number) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return localIsoDate(d)
}
