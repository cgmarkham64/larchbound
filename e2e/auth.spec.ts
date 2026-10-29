import type { Page } from '@playwright/test'
import { expect, test, TEST_PASSWORD, uniqueEmail } from './fixtures'

async function fillLogin(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

async function signedInToTrips(page: Page) {
  await expect(page).toHaveURL(/\/trips$/)
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
}

test('registering lands on Trips, signed in', async ({ page }) => {
  await page.goto('/register')
  await page.getByLabel('Name').fill('New Hiker')
  await page.getByLabel('Email').fill(uniqueEmail())
  await page.getByLabel('Password').fill(TEST_PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()

  await signedInToTrips(page)
  await expect(page.getByText('No trip selected')).toBeVisible()
})

test('signing out then back in keeps the session across a reload', async ({ loggedInPage: page, testUser }) => {
  await page.goto('/trips')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/$/)
  // Signed out for real: the app sends a signed-out visit back to the login page.
  await page.goto('/trips')
  await expect(page).toHaveURL(/\/login$/)

  await fillLogin(page, testUser.user.email, testUser.password)
  await signedInToTrips(page)

  await page.reload()
  await signedInToTrips(page)
})

test('a wrong password shows an error and stays on the login page', async ({ page, testUser }) => {
  await fillLogin(page, testUser.user.email, 'not-the-password')

  await expect(page.getByText(/invalid email or password/i)).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
})

test('a signed-out visit to /plan redirects to the login page', async ({ page }) => {
  await page.goto('/plan')

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
})
