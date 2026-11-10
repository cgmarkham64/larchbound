import { apiAs, expect, test } from './fixtures'
import { isoDateFromToday } from './dates'
import { expectAutosaved, openStage, STAGE, WEATHER_NOTES_PLACEHOLDER } from './planWizard'
import { seedTrip } from './trips'

const PLANNING_TRIP = {
  title: 'Enchantments',
  location: 'Alpine Lakes Wilderness, WA',
  startDate: isoDateFromToday(5),
  endDate: isoDateFromToday(7),
  status: 'planning',
}
// Group gear saved through the API before the stage's UI exists.
const SAVED_GEAR = {
  groupItems: [{ id: 'stove-1', name: 'Shared stove', category: 'kitchen', weightGrams: 200, qty: 1, carriedBySub: null }],
}

test('Gear shows a placeholder, stays out of progress, and keeps what was saved', async ({ loggedInPage: page, testUser }) => {
  const { _id: tripId } = await seedTrip(testUser, PLANNING_TRIP)
  const api = await apiAs(testUser)
  expect((await api.put(`/api/trips/${tripId}`, { data: { planStages: { gear: SAVED_GEAR } } })).ok()).toBe(true)

  await page.goto(`/plan?id=${tripId}`)
  await expect(page.getByRole('button', { name: /Gear\s+coming soon/ })).toBeVisible()

  await openStage(page, tripId, STAGE.gear.n, STAGE.gear.heading)
  await expect(page.getByRole('heading', { name: 'Coming soon' })).toBeVisible()
  await expect(page.getByText('Shared stove')).toBeHidden()

  await openStage(page, tripId, STAGE.weather.n, STAGE.weather.heading)
  await expectAutosaved(page, () => page.getByPlaceholder(WEATHER_NOTES_PLACEHOLDER).fill('Larches should be peak gold'))

  const saved = await (await api.get(`/api/trips/${tripId}`)).json()
  expect(saved.planStages.gear).toEqual(SAVED_GEAR)
  await api.dispose()
})
