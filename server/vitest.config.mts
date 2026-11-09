import { defineConfig } from 'vitest/config'

// Tests live in test/ (outside tsconfig's rootDir) so the tsc build and the
// Docker image are unchanged. server/.env is never loaded — app.ts doesn't
// import dotenv — and the blanks below override anything exported in the
// developer's shell, so tests can't reach a real database, Keycloak or AI key.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    globalSetup: ['test/globalSetup.ts'],
    env: {
      JWT_SECRET: 'test-secret',
      AI_FEATURES_ENABLED: 'false',
      // rateLimit.ts only honours the flag when NODE_ENV is "test".
      NODE_ENV: 'test',
      RATE_LIMITS_DISABLED: 'true',
      LOG_LEVEL: 'silent',
      KEYCLOAK_JWKS_URI: '',
      KEYCLOAK_ISSUER: '',
      ORIGIN_VERIFY_SECRET: '',
      ANTHROPIC_API_KEY: '',
      MONGODB_URI: '',
    },
  },
})
