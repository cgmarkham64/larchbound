// The mongod the in-memory test servers download — matches local dev
// (Homebrew mongodb-community@8.0) and Atlas. Shared by the Vitest global
// setup and the Playwright API (scripts/e2e-api.ts); CI caches on this file.
export const MONGO_VERSION = '8.0.12'
