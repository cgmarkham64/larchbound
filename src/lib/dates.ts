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
