import { expect, test } from './fixtures'
import { isoDateFromToday } from './dates'
import { expectAutosaved, importGpx, nextStage, openStage, startPlan } from './planWizard'
import { tripCard } from './tripsPage'

const GPX_FIXTURE = 'e2e/fixtures/enchantments.gpx'
const TRIP = {
  title: 'Enchantments',
  location: 'Alpine Lakes Wilderness, WA',
  // Inside the 14-day forecast window, so Weather shows the stubbed forecast.
  startDate: isoDateFromToday(5),
  endDate: isoDateFromToday(7),
}
const PLANNED_ROUTE_FILE = /Planned Route\s*10\.4 mi · GPX/
const WEATHER_NOTE = 'Larches should be peak gold'
const DINNER = { name: 'Chili mac', kcal: '650' }

const STAGE = {
  route: { n: 1, heading: 'Pick your route.' },
  weather: { n: 2, heading: 'Check the forecast.' },
  permits: { n: 3, heading: 'Partners & permits.' },
  food: { n: 4, heading: 'Plan the food.' },
}

test('plans a trip from Route through Food, and it all survives a reload', async ({ loggedInPage: page }) => {
  const tripId = await startPlan(page, TRIP)
  const stageRail = page.getByRole('complementary').filter({ hasText: 'This stage' })
  const dayOne = page.getByRole('button', { name: /^D1/ })

  await test.step('Route — import a planned .gpx', async () => {
    await page.getByRole('button', { name: 'Open Route stage' }).click()
    await expectAutosaved(page, () => importGpx(page, GPX_FIXTURE))
    await expect(stageRail).toContainText(PLANNED_ROUTE_FILE)
  })

  await test.step('Weather — stubbed forecast, then a note', async () => {
    await nextStage(page, STAGE.weather.heading)
    await expect(page.getByText('No significant weather risks in the forecast window.')).toBeVisible()
    await expectAutosaved(page, () =>
      page.getByPlaceholder('Conditions, concerns, or anything worth noting…').fill(WEATHER_NOTE))
  })

  await test.step('Permits — mark the trip permit-free', async () => {
    await nextStage(page, STAGE.permits.heading)
    await expectAutosaved(page, () => page.getByRole('button', { name: 'Mark as permit-free →' }).click())
    await expect(page.getByRole('button', { name: 'Mark as permit-free →' })).toBeHidden()
  })

  await test.step('Food — add a dinner on day 1', async () => {
    await nextStage(page, STAGE.food.heading)
    await dayOne.click()
    await page.getByRole('button', { name: 'Add item' }).nth(2).click()
    // The dialog may save as you type, so the whole edit goes inside the wait.
    await expectAutosaved(page, async () => {
      await page.getByPlaceholder('Item name…').fill(DINNER.name)
      await page.getByLabel('kcal').fill(DINNER.kcal)
      await page.getByRole('button', { name: 'Done' }).click()
    })
    await expect(dayOne).toContainText(DINNER.kcal)
  })

  await test.step('everything is still there after a reload', async () => {
    await openStage(page, tripId, STAGE.route.n, STAGE.route.heading)
    await expect(stageRail).toContainText(PLANNED_ROUTE_FILE)
    await openStage(page, tripId, STAGE.weather.n, STAGE.weather.heading)
    await expect(page.getByPlaceholder('Conditions, concerns, or anything worth noting…')).toHaveValue(WEATHER_NOTE)
    await openStage(page, tripId, STAGE.permits.n, STAGE.permits.heading)
    await expect(page.getByRole('button', { name: 'Mark as permit-free →' })).toBeHidden()
    await openStage(page, tripId, STAGE.food.n, STAGE.food.heading)
    await expect(dayOne).toContainText(DINNER.kcal)
  })

  // A fresh user has exactly one trip, so the status chip is unambiguous.
  await test.step('the trip is listed as Planning on Trips, and a click on the card reopens it', async () => {
    await page.goto('/trips')
    await expect(tripCard(page, TRIP.title)).toBeVisible()
    await expect(page.getByText('Planning', { exact: true })).toBeVisible()
    // A click on the location line, not the title: the title button's overlay covers the whole
    // card, so Playwright (rightly) sees it intercepting — `force` clicks the spot regardless.
    await page.getByText(TRIP.location, { exact: true }).click({ force: true })
    await expect(page).toHaveURL(new RegExp(`/plan\\?id=${tripId}`))
  })
})
