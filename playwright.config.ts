import { defineConfig, devices } from '@playwright/test'
import { API_PORT, API_URL, JWT_SECRET, WEB_PORT, WEB_URL } from './e2e/e2e.constants'

const E2E_MONGODB_URI = process.env.E2E_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/larchbound-e2e'
const SERVER_START_TIMEOUT_MS = 120_000
const CI_RETRIES = 2
const IS_CI = !!process.env.CI

// Blanks override anything in server/.env (dotenv never overwrites a set
// variable), so e2e can't reach Keycloak, the AI APIs or the origin check.
const API_ENV = {
  PORT: String(API_PORT),
  MONGODB_URI: E2E_MONGODB_URI,
  CORS_ORIGIN: WEB_URL,
  JWT_SECRET,
  AI_FEATURES_ENABLED: 'false',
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
      // Drops the e2e DB first (the script refuses anything but a local *-e2e DB). Only on a
      // fresh start: locally, an e2e API still running from an earlier run is reused as is.
      command: 'npx tsx scripts/reset-e2e-db.ts && npx tsx src/index.ts',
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
