import { expect, test } from './fixtures'

const UNKNOWN_PATH = '/no-such-trail'

test('an unknown address shows "Off trail", and its link leads back to the landing page', async ({ page }) => {
  await page.goto(UNKNOWN_PATH)

  await expect(page.getByRole('heading', { name: 'Off trail' })).toBeVisible()
  await expect(page).toHaveTitle(/Page not found/)
  await page.getByRole('link', { name: 'Back to the trailhead' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('signed in, the "Off trail" link goes on to Trips', async ({ loggedInPage: page }) => {
  await page.goto(UNKNOWN_PATH)

  await expect(page.getByRole('heading', { name: 'Off trail' })).toBeVisible()
  await page.getByRole('link', { name: 'Back to the trailhead' }).click()
  await expect(page).toHaveURL(/\/trips$/)
})
