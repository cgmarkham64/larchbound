import type { Page } from '@playwright/test'
import { apiAs, expect, test } from './fixtures'
import type { TestUser } from './fixtures'

async function seedCloset(user: TestUser) {
  const api = await apiAs(user)
  const homemade = (name: string, category: string, weightGrams: number) => ({ overrides: { name, category, weightGrams } })
  for (const item of [homemade('Tarp', 'shelter', 500), homemade('Quilt', 'sleep', 600), homemade('Bottle', 'water', 36)]) {
    expect((await api.post('/api/gear-items', { data: item })).ok()).toBe(true)
  }
  await api.dispose()
}

async function loadoutsOf(user: TestUser) {
  const api = await apiAs(user)
  const loadouts = await (await api.get('/api/loadouts')).json()
  await api.dispose()
  return loadouts
}

async function openLoadouts(page: Page) {
  await page.goto('/gear')
  await page.getByRole('tab', { name: /Loadouts/ }).click()
}

test('builds a loadout from the closet, and it survives a reload', async ({ loggedInPage: page, testUser }) => {
  await seedCloset(testUser)
  await openLoadouts(page)
  await page.getByRole('button', { name: 'New loadout' }).click()

  const name = page.getByLabel('Loadout name')
  await name.fill('Summer Sierra')
  await name.press('Enter')
  await page.getByRole('button', { name: 'Add Tarp' }).click()
  await page.getByRole('button', { name: 'Add Quilt' }).click()
  await page.getByRole('button', { name: 'Add Bottle' }).click()
  await page.getByRole('button', { name: 'More Bottle' }).click()

  // 500 + 600 + 2 × 36 g = 1172 g
  await expect(page.getByText('2.6 lb').first()).toBeVisible()
  await expect(page.getByRole('img', { name: 'Default for new trips' })).toBeVisible()
  await expect.poll(async () => (await loadoutsOf(testUser))[0]?.items?.length).toBe(3)

  await page.reload()
  await page.getByRole('tab', { name: /Loadouts/ }).click()
  await expect(page.getByLabel('Loadout name')).toHaveValue('Summer Sierra')
  await expect(page.getByRole('button', { name: 'Fewer Bottle' })).toBeEnabled()

  // Deleting a closet item warns that it leaves the loadout too.
  await page.getByRole('tab', { name: /Closet/ }).click()
  await page.getByRole('button', { name: /Tarp/ }).click()
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText("Tarp leaves your closet and the loadout it's in.")).toBeVisible()
})

test('moves the default between loadouts and deletes one', async ({ loggedInPage: page, testUser }) => {
  await seedCloset(testUser)
  await openLoadouts(page)
  await page.getByRole('button', { name: 'New loadout' }).click()
  await expect(page.getByLabel('Loadout name')).toHaveValue('New loadout')
  await page.getByRole('button', { name: '+ New loadout' }).click()
  await expect(page.getByLabel('Loadout name')).toHaveValue('New loadout 2')

  await page.getByRole('button', { name: 'Make default' }).click()
  await expect.poll(async () => (await loadoutsOf(testUser)).filter((l: { isDefault: boolean }) => l.isDefault).map((l: { name: string }) => l.name))
    .toEqual(['New loadout 2'])

  // Deleting the default hands it to the oldest loadout left — there's always one.
  await page.getByRole('button', { name: 'Delete loadout' }).click()
  await page.getByRole('dialog', { name: 'Delete this loadout?' }).getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByLabel('Loadout name')).toHaveValue('New loadout')
  await expect(page.getByRole('img', { name: 'Default for new trips' })).toBeVisible()
  await expect.poll(async () => (await loadoutsOf(testUser)).map((l: { isDefault: boolean }) => l.isDefault)).toEqual([true])
})
