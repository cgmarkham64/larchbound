import type { Page } from '@playwright/test'
import { expect } from './fixtures'

/** `n` is the 1-based `?stage=` number; `heading` is the stage's h1. */
export const STAGE = {
  route: { n: 1, heading: 'Pick your route.' },
  weather: { n: 2, heading: 'Check the forecast.' },
  permits: { n: 3, heading: 'Partners & permits.' },
  food: { n: 4, heading: 'Plan the food.' },
  gear: { n: 5, heading: 'Pack the gear.' },
}

export const WEATHER_NOTES_PLACEHOLDER = 'Conditions, concerns, or anything worth noting…'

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
  const dialog = page.getByRole('dialog', { name: 'Name your trip' })
  await dialog.getByLabel('Trip name').fill(setup.title)
  await dialog.getByLabel('Location').fill(setup.location)
  await dialog.getByLabel('Start date').fill(setup.startDate)
  await dialog.getByLabel('End date').fill(setup.endDate)
  await dialog.getByRole('button', { name: 'Save & start planning' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('heading', { level: 1, name: setup.title })).toBeVisible()
  return new URL(page.url()).searchParams.get('id') ?? ''
}

// Autosave PUTs shared stages to /api/trips/:id and the caller's own food to /api/trips/:id/food.
const AUTOSAVE_PATH = /^\/api\/trips\/[0-9a-f]{24}(\/food)?$/

/**
 * Runs `edit`, then waits for the autosave it triggers to land and for nothing
 * else to be pending. Listens for the PUT before editing, so a save that
 * finishes quickly can't be missed.
 */
export async function expectAutosaved(page: Page, edit: () => Promise<void>) {
  const saved = page.waitForResponse(
    (res) => res.request().method() === 'PUT' && AUTOSAVE_PATH.test(new URL(res.url()).pathname),
  )
  await edit()
  expect((await saved).ok()).toBe(true)
  await expect(page.getByRole('status', { name: 'Save status' })).toHaveText('saved')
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

export interface FoodItem {
  name: string
  kcal: string
}

// Breakfast, lunch, dinner, snacks — each slot of the day dialog has its own "Add item".
const DINNER_SLOT = 2

/** On the Food stage: adds `item` as dinner on day `day`, and waits for it to autosave. */
export async function addDinner(page: Page, day: number, item: FoodItem) {
  await page.getByRole('button', { name: new RegExp(`^D${day}`) }).click()
  await page.getByRole('button', { name: 'Add item' }).nth(DINNER_SLOT).click()
  // The dialog may save as you type, so the whole edit goes inside the wait.
  await expectAutosaved(page, async () => {
    await page.getByPlaceholder('Item name…').fill(item.name)
    await page.getByLabel('kcal').fill(item.kcal)
    await page.getByRole('button', { name: 'Done' }).click()
  })
}
