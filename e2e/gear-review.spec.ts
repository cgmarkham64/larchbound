import { test, expect, registerUser } from './fixtures'
import { addProduct, makeAdmin, suggestCorrection, uniqueBrand } from './catalog'
import { openNotifications } from './tripsPage'

// Catalog review on /gear's admin-only Catalog tab, reached from the bell. The admin is made
// before anything is added, so their notices are raised. Weights show in the default imperial units.

test('an admin approves a suggested correction from the bell, and its notice goes away', async ({ request, pageAs }) => {
  const admin = await registerUser(request, 'Catalog Admin')
  await makeAdmin(admin)
  const owner = await registerUser(request, 'Gear Owner')
  const product = await addProduct(owner, { brand: uniqueBrand(), name: 'X-Mid 2', category: 'shelter', weightGrams: 1050 })
  await suggestCorrection(owner, product._id, { weightGrams: 975 }, 'Weighed mine on a kitchen scale')
  const label = `${product.brand} ${product.name}`

  const page = await pageAs(admin)
  await page.goto('/trips')
  await openNotifications(page)
  await page.getByRole('link', { name: `Review ${label}` }).click()

  const dialog = page.getByRole('dialog', { name: label })
  await expect(dialog.getByText('Weighed mine on a kitchen scale')).toBeVisible()
  await dialog.getByRole('button', { name: 'Approve' }).click()
  await expect(dialog.getByRole('region', { name: 'Suggested corrections' })).toBeHidden()
  await expect(dialog).toContainText('Weight 34.4 oz')

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await openNotifications(page)
  await expect(page.getByRole('link', { name: 'Review catalog products' })).toBeVisible()
  await expect(page.getByRole('link', { name: `Review ${label}` })).toHaveCount(0)
})

test('the running count opens the catalog filtered to what needs review, where verifying clears a product', async ({ request, pageAs }) => {
  const admin = await registerUser(request, 'Catalog Admin')
  await makeAdmin(admin)
  const owner = await registerUser(request, 'Gear Owner')
  const product = await addProduct(owner, { brand: uniqueBrand(), name: 'BV450', category: 'food-storage', weightGrams: 940 })

  const page = await pageAs(admin)
  await page.goto('/trips')
  await openNotifications(page)
  await page.getByRole('link', { name: 'Review catalog products' }).click()

  await expect(page.getByRole('tab', { name: /Catalog/ })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('combobox', { name: 'Status' })).toHaveValue('review')
  const row = page.getByRole('row').filter({ hasText: product.brand })
  await row.getByRole('button', { name: 'Verify' }).click()
  await expect(row).toHaveCount(0)
})

test('only admins get the catalog — anyone else sent there sees their closet', async ({ loggedInPage: page }) => {
  await page.goto('/gear?tab=catalog')
  await expect(page.getByRole('tab', { name: /Closet/ })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tab', { name: /Catalog/ })).toHaveCount(0)
})
