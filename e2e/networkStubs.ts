import { readFileSync } from 'node:fs'
import type { BrowserContext, Route } from '@playwright/test'

// Every third-party API the browser calls gets a canned answer, and anything
// else off localhost is aborted — specs never depend on the real internet.

const FIXTURES_DIR = new URL('./fixtures/', import.meta.url)
const fixture = (name: string) => readFileSync(new URL(name, FIXTURES_DIR))

const FORECAST_DAYS = 14
const ARCHIVE_DAYS = 30
const DAY_MS = 86_400_000
const ISO_DATE_LENGTH = 10
const FORECAST_GRID_ELEVATION_M = 1800
const STUB_ELEVATION_M = 1500
const CLEAR_SKY_WMO = 0
const MILD_HIGH_C = 18
const MILD_LOW_C = 6
const LOW_PRECIP_PCT = 10
const LIGHT_WIND_KMH = 12
const WESTERLY_DEG = 270

const isoDay = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * DAY_MS).toISOString().slice(0, ISO_DATE_LENGTH)

const repeat = <T>(length: number, value: T) => Array.from({ length }, () => value)

function forecast() {
  return {
    elevation: FORECAST_GRID_ELEVATION_M,
    daily: {
      time: Array.from({ length: FORECAST_DAYS }, (_, i) => isoDay(i)),
      temperature_2m_max: repeat(FORECAST_DAYS, MILD_HIGH_C),
      temperature_2m_min: repeat(FORECAST_DAYS, MILD_LOW_C),
      precipitation_probability_max: repeat(FORECAST_DAYS, LOW_PRECIP_PCT),
      weathercode: repeat(FORECAST_DAYS, CLEAR_SKY_WMO),
      windspeed_10m_max: repeat(FORECAST_DAYS, LIGHT_WIND_KMH),
      winddirection_10m_dominant: repeat(FORECAST_DAYS, WESTERLY_DEG),
    },
  }
}

function climateArchive() {
  return {
    daily: {
      temperature_2m_max: repeat(ARCHIVE_DAYS, MILD_HIGH_C),
      temperature_2m_min: repeat(ARCHIVE_DAYS, MILD_LOW_C),
      precipitation_sum: repeat(ARCHIVE_DAYS, 0),
      snowfall_sum: repeat(ARCHIVE_DAYS, 0),
    },
  }
}

/** Open-Meteo's elevation API — one value per comma-separated latitude. */
function openMeteoElevation(url: URL) {
  const count = (url.searchParams.get('latitude') ?? '').split(',').length
  return { elevation: repeat(count, STUB_ELEVATION_M) }
}

/** Open-Elevation's POST lookup — one result per requested location. */
function openElevation(route: Route) {
  const body: unknown = route.request().postDataJSON()
  const locations = typeof body === 'object' && body !== null && 'locations' in body ? body.locations : []
  const count = Array.isArray(locations) ? locations.length : 0
  return { results: repeat(count, { elevation: STUB_ELEVATION_M }) }
}

const json = (route: Route, body: unknown) => route.fulfill({ json: body })
const raw = (route: Route, contentType: string, name: string) =>
  route.fulfill({ contentType, body: fixture(name) })

type Handler = (route: Route, url: URL) => Promise<void>

const STUBS: [RegExp, Handler][] = [
  [/^api\.open-meteo\.com\/v1\/forecast/, (r) => json(r, forecast())],
  [/^api\.open-meteo\.com\/v1\/elevation/, (r, url) => json(r, openMeteoElevation(url))],
  [/^archive-api\.open-meteo\.com\//, (r) => json(r, climateArchive())],
  [/^api\.open-elevation\.com\//, (r) => json(r, openElevation(r))],
  [/^nominatim\.openstreetmap\.org\/search/, (r) => raw(r, 'application/json', 'nominatim-search.json')],
  [/^nominatim\.openstreetmap\.org\/reverse/, (r) => raw(r, 'application/json', 'nominatim-reverse.json')],
  [/^overpass-api\.de\//, (r) => raw(r, 'application/json', 'overpass.json')],
  [/(^|\.)(tile\.opentopomap\.org|basemaps\.cartocdn\.com)\//, (r) => raw(r, 'image/png', 'tile.png')],
]

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])

async function handle(route: Route) {
  const url = new URL(route.request().url())
  if (LOCAL_HOSTS.has(url.hostname) || url.protocol === 'data:') return route.fallback()
  const target = `${url.hostname}${url.pathname}`
  const stub = STUBS.find(([pattern]) => pattern.test(target))
  if (stub) return stub[1](route, url)
  // A new third-party API needs a stub above — this line says which one.
  console.warn(`[e2e] blocked unstubbed request: ${url.origin}${url.pathname}`)
  return route.abort('blockedbyclient')
}

export async function stubExternalNetwork(context: BrowserContext) {
  await context.route('**/*', handle)
}
