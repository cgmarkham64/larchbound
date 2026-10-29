import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { getTripStatus, seedTrip } from './trips'
import { openTrip, tripCard } from './tripsPage'

const HTTP_NOT_FOUND = 404

function deleteDialog(page: Page) {
  return page.getByRole('dialog', { name: 'Delete trip?' })
}

test('deleting a trip from its detail view removes it for good', async ({ loggedInPage: page, testUser }) => {
  const trip = await seedTrip(testUser)
  await openTrip(page, trip.title)

  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(deleteDialog(page)).toContainText(`${trip.title} will be permanently deleted.`)
  await deleteDialog(page).getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(deleteDialog(page)).toBeHidden()

  await expect(page.getByText('No trip selected')).toBeVisible()
  await expect(tripCard(page, trip.title)).toBeHidden()
  await page.reload()
  await expect(tripCard(page, trip.title)).toBeHidden()
  expect(await getTripStatus(testUser, trip._id)).toBe(HTTP_NOT_FOUND)

  // An old link to the trip's plan says it's gone, and leads back to Trips.
  await page.goto(`/plan?id=${trip._id}`)
  await expect(page.getByText("This trip isn't here anymore")).toBeVisible()
  await page.getByRole('link', { name: 'Back to Trips' }).click()
  await expect(page).toHaveURL(/\/trips$/)
})

test('the sidebar delete button asks first, and Cancel keeps the trip', async ({ loggedInPage: page, testUser }) => {
  const kept = await seedTrip(testUser, { title: 'Kept trip' })
  const doomed = await seedTrip(testUser, { title: 'Doomed trip' })
  await page.goto('/trips')

  await page.getByRole('button', { name: `Delete ${kept.title}` }).click()
  await deleteDialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(deleteDialog(page)).toBeHidden()
  await expect(tripCard(page, kept.title)).toBeVisible()

  await page.getByRole('button', { name: `Delete ${doomed.title}` }).click()
  await deleteDialog(page).getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(deleteDialog(page)).toBeHidden()
  await expect(tripCard(page, doomed.title)).toBeHidden()
  await expect(tripCard(page, kept.title)).toBeVisible()
})
