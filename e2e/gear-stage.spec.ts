import { apiAs, expect, test } from './fixtures'
import type { TestUser } from './fixtures'
import { isoDateFromToday } from './dates'
import { openStage, STAGE } from './planWizard'
import { seedTrip } from './trips'

const PLANNING_TRIP = {
  title: 'Enchantments',
  location: 'Alpine Lakes Wilderness, WA',
  startDate: isoDateFromToday(5),
  endDate: isoDateFromToday(7),
  status: 'planning',
}

interface PackRow { name: string; addedForTrip: boolean; leftHome: boolean }

/** A closet of three, and a default loadout holding two of them. */
async function seedGear(user: TestUser) {
  const api = await apiAs(user)
  const add = async (name: string, category: string, weightGrams: number) =>
    (await (await api.post('/api/gear-items', { data: { overrides: { name, category, weightGrams } } })).json())._id
  const tarp = await add('Tarp', 'shelter', 500)
  const quilt = await add('Quilt', 'sleep', 600)
  await add('Bottle', 'water', 36)
  const items = [{ gearItemId: tarp, use: 'carried' }, { gearItemId: quilt, use: 'carried' }]
  expect((await api.post('/api/loadouts', { data: { name: 'Summer Sierra', items } })).ok()).toBe(true)
  await api.dispose()
}

async function savedState(user: TestUser, tripId: string) {
  const api = await apiAs(user)
  const { gear } = await (await api.get(`/api/trips/${tripId}/gear`)).json()
  const [loadout] = await (await api.get('/api/loadouts')).json()
  await api.dispose()
  const rows: PackRow[] = gear.items.map(({ name, addedForTrip, leftHome }: PackRow) => ({ name, addedForTrip, leftHome }))
  return { rows, loadoutSize: loadout.items.length }
}

test('a new trip starts from the default loadout, and trip changes leave the loadout alone', async ({ loggedInPage: page, testUser }) => {
  await seedGear(testUser)
  const { _id: tripId } = await seedTrip(testUser, PLANNING_TRIP)

  await openStage(page, tripId, STAGE.gear.n, STAGE.gear.heading)
  await expect(page.getByText('Started from Summer Sierra')).toBeVisible()
  const pack = page.getByRole('region', { name: /My pack/ })
  await expect(pack.getByText('Tarp', { exact: true })).toBeVisible()
  await expect(pack.getByText('Quilt', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Remove Tarp' }).click()
  await expect(pack.getByText('· Left home')).toBeVisible()
  await page.getByRole('button', { name: '+ Add from closet' }).click()
  const picker = page.getByRole('dialog', { name: 'Add to my pack' })
  await picker.getByRole('button', { name: 'Add Bottle' }).click()
  await picker.getByRole('button', { name: 'Close' }).click()
  await expect(pack.getByText('· Added for this trip')).toBeVisible()

  await expect.poll(() => savedState(testUser, tripId)).toEqual({
    rows: [
      { name: 'Tarp', addedForTrip: false, leftHome: true },
      { name: 'Quilt', addedForTrip: false, leftHome: false },
      { name: 'Bottle', addedForTrip: true, leftHome: false },
    ],
    loadoutSize: 2,
  })

  await page.reload()
  await expect(page.getByRole('button', { name: 'Pack Tarp again' })).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Pack weight' })).toContainText('1 of 1')
})
