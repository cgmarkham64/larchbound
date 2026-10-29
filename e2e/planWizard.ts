import type { Page } from '@playwright/test'
import { expect } from './fixtures'

const ISO_DATE_LENGTH = 10

/** `yyyy-mm-dd` for a local calendar day `offsetDays` from today, as a date input wants it. */
export function localIsoDate(offsetDays: number) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, ISO_DATE_LENGTH)
}

export interface TripSetup {
  title: string
  location: string
  startDate: string
  endDate: string
}

/** Opens `/plan`, waits for the auto-created trip, and fills the "Name your trip" dialog. */
export async function startPlan(page: Page, setup: TripSetup) {
  await page.goto('/plan')
  await expect(page).toHaveURL(/[?&]id=[0-9a-f]{24}/)
  await page.getByLabel('Trip name').fill(setup.title)
  await page.getByLabel('Location').fill(setup.location)
  await page.getByLabel('Start date').fill(setup.startDate)
  await page.getByLabel('End date').fill(setup.endDate)
  await page.getByRole('button', { name: 'Save & start planning' }).click()
  await expect(page.getByRole('heading', { level: 1, name: setup.title })).toBeVisible()
  return new URL(page.url()).searchParams.get('id') ?? ''
}

/**
 * Waits out one autosave cycle: the indicator leaves "saved" as soon as an edit
 * is queued (the debounce keeps it there ≥ 800 ms), then returns once it lands.
 */
export async function expectAutosaved(page: Page) {
  const status = page.getByRole('status', { name: 'Save status' })
  await expect(status).not.toHaveText('saved')
  await expect(status).toHaveText('saved')
}

export async function nextStage(page: Page, heading: string) {
  await page.getByRole('button', { name: 'Next stage' }).click()
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
}

/** Opens a plan straight onto a stage (1-based, as `?stage=` takes it). */
export async function openStage(page: Page, tripId: string, stage: number, heading: string) {
  await page.goto(`/plan?id=${tripId}&stage=${stage}`)
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
}

export async function importGpx(page: Page, fixturePath: string) {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Import .gpx' }).click()
  await (await chooser).setFiles(fixturePath)
}
