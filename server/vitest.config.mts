import { defineConfig } from 'vitest/config'

// Tests live in test/ (outside tsconfig's rootDir) so the tsc build and the
// Docker image are unchanged. server/.env is never loaded — app.ts doesn't
// import dotenv — so tests can't reach a real database or AI key.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    globalSetup: ['test/globalSetup.ts'],
    env: {
      JWT_SECRET: 'test-secret',
      AI_FEATURES_ENABLED: 'false',
      RATE_LIMITS_DISABLED: 'true',
      LOG_LEVEL: 'silent',
    },
  },
})
