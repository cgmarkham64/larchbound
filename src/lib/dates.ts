/**
 * `yyyy-mm-dd` for the calendar day `d` falls on in the browser's time zone —
 * what a date input shows and what trip dates mean. `toISOString()` gives the
 * UTC day instead, which is tomorrow on a US evening and yesterday at local
 * midnight east of UTC.
 */
export function localIsoDate(d: Date = new Date()): string {
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${month}-${day}`
}

const MS_PER_MINUTE = 60_000
const MINUTES_PER_HOUR = 60
const HOURS_PER_DAY = 24
const DAYS_PER_WEEK = 7

/** "just now", "5m ago", "3h ago", "2d ago", then the date. */
export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / MS_PER_MINUTE)
  if (mins < 1) return 'just now'
  if (mins < MINUTES_PER_HOUR) return `${mins}m ago`
  const hrs = Math.floor(mins / MINUTES_PER_HOUR)
  if (hrs < HOURS_PER_DAY) return `${hrs}h ago`
  const days = Math.floor(hrs / HOURS_PER_DAY)
  if (days < DAYS_PER_WEEK) return `${days}d ago`
  return new Date(iso).toLocaleDateString()
}
