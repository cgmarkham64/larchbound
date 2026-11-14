// Own ports, so a running `npm run dev:all` (dev DB on :8000) is never reused
// by mistake — `reuseExistingServer` only ever picks up an earlier e2e server.
export const API_PORT = 8100
export const WEB_PORT = 5174
export const API_URL = `http://localhost:${API_PORT}`
export const WEB_URL = `http://localhost:${WEB_PORT}`
export const JWT_SECRET = 'e2e-secret'

// The e2e API's in-memory MongoDB, pinned so specs can reach it directly — only to set what the
// app has no endpoint for (an admin role is set by hand in Atlas). Loopback only.
export const MONGO_HOST = '127.0.0.1'
export const MONGO_PORT = 8101
export const DB_NAME = 'larchbound-e2e'
export const MONGO_URL = `mongodb://${MONGO_HOST}:${MONGO_PORT}`
