import { randomUUID } from 'node:crypto'
import type { Page } from '@playwright/test'
import { apiAs, expect, test } from './fixtures'
import type { TestUser } from './fixtures'

// The catalog is shared by every user, and an e2e API can be reused across runs,
// so each test's products get a brand nobody else has.
const uniqueBrand = () => `E2E${randomUUID().slice(0, 8)}`

async function seedProduct(user: TestUser, product: Record<string, unknown>) {
  const api = await apiAs(user)
  const res = await api.post('/api/gear/catalog', { data: { product } })
  expect(res.ok(), await res.text()).toBe(true)
  await api.dispose()
}

async function closetOf(user: TestUser) {
  const api = await apiAs(user)
  const items = await (await api.get('/api/gear-items')).json()
  await api.dispose()
  return items
}

async function openAddGear(page: Page, query: string) {
  await page.goto('/gear')
  await page.getByRole('button', { name: 'Add gear' }).first().click()
  await page.getByPlaceholder('Brand or model, e.g. exos 58').fill(query)
}

test('adds a homemade item that stays out of the catalog', async ({ loggedInPage: page }) => {
  await openAddGear(page, 'First aid kit')
  await page.getByRole('button', { name: "It's homemade (stays private)" }).click()

  await page.getByLabel('Category').selectOption('first-aid')
  await page.getByLabel(/Your weight/).fill('4.9')
  await page.getByRole('button', { name: 'Add to my closet' }).click()

  const card = page.getByRole('button', { name: /First aid kit/ })
  await expect(card).toContainText('4.9 oz')
  await expect(card).toContainText('Homemade · private')
  await expect(page.getByRole('button', { name: 'First aid 1', exact: true })).toBeVisible()
})

test('picks a catalog product and size, then trims its weight', async ({ loggedInPage: page, testUser }) => {
  const brand = uniqueBrand()
  await seedProduct(testUser, {
    brand, name: 'X-Mid 2', category: 'shelter',
    variants: [{ label: 'Solid', weightGrams: 1130 }, { label: 'Mesh', weightGrams: 1110 }],
  })

  await openAddGear(page, `${brand} x-mid`)
  await page.getByRole('button', { name: 'This one' }).click()
  await page.getByLabel('Your size').selectOption({ label: 'Mesh · 39.2 oz' })
  await page.getByRole('button', { name: 'Add to my closet' }).click()

  const card = page.getByRole('button', { name: /X-Mid 2/ })
  await expect(card).toContainText('39.2 oz')

  await card.click()
  await page.getByLabel(/Your weight/).fill('37')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(card).toContainText('37.0 oz')
  await expect(card).toContainText('Modified · −2.2 oz')
  const savedGrams = (await closetOf(testUser))[0].overrides.weightGrams

  // Regression: the box shows the weight rounded, and saving sent that back — every save drifted it.
  await card.click()
  await page.getByLabel('Color').fill('Spruce green')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(card).toContainText('Spruce green')
  expect((await closetOf(testUser))[0].overrides.weightGrams).toBe(savedGrams)

  // Regression: Retire saved only the flag, dropping unsaved edits.
  await card.click()
  await page.getByLabel('Notes').fill('Seam-sealed')
  await page.getByRole('button', { name: 'Retire' }).click()
  await expect(card).toBeHidden()
  expect((await closetOf(testUser))[0]).toMatchObject({ retired: true, notes: 'Seam-sealed' })
})

test('warns about a look-alike when entering a product by hand', async ({ loggedInPage: page, testUser }) => {
  const brand = uniqueBrand()
  await seedProduct(testUser, { brand, name: 'Mariposa', category: 'pack' })

  await openAddGear(page, 'Mariposa 60')
  await page.getByRole('button', { name: 'Enter the details myself' }).click()
  await page.getByLabel('Brand').fill(brand)
  await page.getByLabel('Category').first().selectOption('pack')
  await page.getByRole('button', { name: 'Add to catalog and my closet' }).click()

  await expect(page.getByText('Is it one of these?')).toBeVisible()
  await page.getByRole('button', { name: 'Use this one' }).click()
  await expect(page.getByRole('heading', { name: 'Add to your closet' })).toBeVisible()
  await page.getByRole('button', { name: 'Add to my closet' }).click()
  await expect(page.getByRole('button', { name: /Mariposa/ })).toBeVisible()
})

test('says an exact match is already in the catalog instead of offering to save again', async ({ loggedInPage: page, testUser }) => {
  const brand = uniqueBrand()
  await seedProduct(testUser, { brand, name: 'Exos 58', category: 'pack' })

  await openAddGear(page, 'exos-58')
  await page.getByRole('button', { name: 'Enter the details myself' }).click()
  await page.getByLabel('Brand').fill(brand.toLowerCase())
  await page.getByRole('button', { name: 'Add to catalog and my closet' }).click()

  await expect(page.getByText("It's already in the catalog.")).toBeVisible()
  await expect(page.getByRole('button', { name: /Mine's different/ })).toBeHidden()
})

test('shows the closet as a table, sorts by column, and remembers the view', async ({ loggedInPage: page, testUser }) => {
  const api = await apiAs(testUser)
  for (const [name, weightGrams] of [['Aeros pillow', 60], ['NeoAir XLite', 370], ['Revelation 20', 640]] as const) {
    expect((await api.post('/api/gear-items', { data: { overrides: { name, category: 'sleep', weightGrams } } })).ok()).toBe(true)
  }
  await api.dispose()

  await page.goto('/gear')
  await page.getByRole('button', { name: 'Table' }).click()
  const names = page.getByRole('table').locator('tbody td:first-child')
  await expect(names).toHaveText(['Revelation 20', 'NeoAir XLite', 'Aeros pillow'])
  await expect(page.getByLabel('Sort')).toBeHidden()

  await page.getByRole('button', { name: 'Name' }).click()
  await expect(names).toHaveText(['Aeros pillow', 'NeoAir XLite', 'Revelation 20'])
  await page.getByRole('button', { name: 'Name' }).click()
  await expect(names).toHaveText(['Revelation 20', 'NeoAir XLite', 'Aeros pillow'])

  await page.getByRole('button', { name: 'NeoAir XLite' }).click()
  await expect(page.getByLabel(/Your weight/)).toBeVisible()
  await page.keyboard.press('Escape')

  await page.reload()
  await expect(page.getByRole('table')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Table' })).toHaveAttribute('aria-pressed', 'true')
})
