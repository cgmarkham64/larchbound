import { defineConfig, devices } from '@playwright/test'
import { API_PORT, API_URL, JWT_SECRET, WEB_PORT, WEB_URL } from './e2e/e2e.constants'

const SERVER_START_TIMEOUT_MS = 120_000
const CI_RETRIES = 2
const IS_CI = !!process.env.CI

// Blanks override anything in server/.env (dotenv never overwrites a set
// variable), so e2e can't reach Keycloak, the AI APIs or the origin check.
const API_ENV = {
  PORT: String(API_PORT),
  CORS_ORIGIN: WEB_URL,
  JWT_SECRET,
  AI_FEATURES_ENABLED: 'false',
  // rateLimit.ts only honours the flag when NODE_ENV is "test".
  NODE_ENV: 'test',
  RATE_LIMITS_DISABLED: 'true',
  MAX_BETA_USERS: '1000',
  BETA_CAP_EXEMPT_EMAILS: '',
  KEYCLOAK_JWKS_URI: '',
  KEYCLOAK_ISSUER: '',
  ORIGIN_VERIFY_SECRET: '',
  ANTHROPIC_API_KEY: '',
  USDA_FDC_API_KEY: '',
  LOG_LEVEL: 'warn',
}

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: IS_CI,
  retries: IS_CI ? CI_RETRIES : 0,
  reporter: IS_CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // A fresh in-memory mongod per start (first run downloads it, ~80 MB). Locally, an e2e
      // API still running from an earlier run is reused as is, data and all.
      command: 'npx tsx scripts/e2e-api.ts',
      cwd: 'server',
      url: `${API_URL}/health`,
      env: API_ENV,
      reuseExistingServer: !IS_CI,
      timeout: SERVER_START_TIMEOUT_MS,
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort`,
      url: WEB_URL,
      env: { VITE_API_URL: API_URL, VITE_LOCAL_AUTH: 'true' },
      reuseExistingServer: !IS_CI,
      timeout: SERVER_START_TIMEOUT_MS,
    },
  ],
})
