import { randomUUID } from 'node:crypto'
import { test as base, expect, request as playwrightRequest } from '@playwright/test'
import type { APIRequestContext, BrowserContext, Page } from '@playwright/test'
import { API_URL } from './e2e.constants'
import { stubExternalNetwork } from './networkStubs'

export const TEST_PASSWORD = 'larch-e2e-1234'
const AUTH_STORAGE_KEY = 'larchbound-auth'
const SEEDED_FLAG_KEY = 'e2e-auth-seeded'
// zustand's persist middleware wraps the state with the store version.
const AUTH_STORE_VERSION = 0

export interface TestUser {
  token: string
  user: { id: string; email: string; name: string }
  password: string
}

/** A fresh account per call, so specs never share state and can run in parallel. */
export function uniqueEmail() {
  return `e2e-${randomUUID()}@test.local`
}

export async function registerUser(request: APIRequestContext, name = 'E2E Hiker'): Promise<TestUser> {
  const res = await request.post(`${API_URL}/api/auth/register`, {
    data: { name, email: uniqueEmail(), password: TEST_PASSWORD },
  })
  expect(res.ok(), await res.text()).toBe(true)
  const { token, user } = await res.json()
  return { token, user, password: TEST_PASSWORD }
}

/** A Bearer-authed request context for seeding data as `user`. */
export function apiAs(user: TestUser) {
  return playwrightRequest.newContext({
    baseURL: API_URL,
    extraHTTPHeaders: { Authorization: `Bearer ${user.token}` },
  })
}

/**
 * Seeds the persisted auth store before the first page script runs. Init
 * scripts run on every load, so a sessionStorage flag (which survives reloads
 * and navigations in the tab) makes it seed once — otherwise a sign-out would
 * be undone by the very next load.
 */
export async function signInAs(page: Page, { token, user }: TestUser) {
  const stored = JSON.stringify({ state: { token, user }, version: AUTH_STORE_VERSION })
  await page.addInitScript(
    ([authKey, value, flagKey]) => {
      if (window.sessionStorage.getItem(flagKey)) return
      window.localStorage.setItem(authKey, value)
      window.sessionStorage.setItem(flagKey, 'true')
    },
    [AUTH_STORAGE_KEY, stored, SEEDED_FLAG_KEY] as const,
  )
}

interface Fixtures {
  /** A registered user — not signed in until `loggedInPage` or `signInAs`. */
  testUser: TestUser
  /** `page`, already signed in as `testUser`. */
  loggedInPage: Page
  /** A page signed in as `user`, in a browser context of its own — for a second person in the same test. */
  pageAs: (user: TestUser) => Promise<Page>
}

export const test = base.extend<Fixtures>({
  // Auto-applied to every page in the context, including ones a spec opens itself.
  context: async ({ context }, use) => {
    await stubExternalNetwork(context)
    await use(context)
  },
  testUser: async ({ request }, use) => {
    await use(await registerUser(request))
  },
  loggedInPage: async ({ page, testUser }, use) => {
    await signInAs(page, testUser)
    await use(page)
  },
  pageAs: async ({ browser }, use) => {
    const contexts: BrowserContext[] = []
    await use(async (user) => {
      const context = await browser.newContext()
      contexts.push(context)
      await stubExternalNetwork(context)
      const page = await context.newPage()
      await signInAs(page, user)
      return page
    })
    await Promise.all(contexts.map((c) => c.close()))
  },
})

export { expect }
