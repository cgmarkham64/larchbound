// Own ports, so a running `npm run dev:all` (dev DB on :8000) is never reused
// by mistake — `reuseExistingServer` only ever picks up an earlier e2e server.
export const API_PORT = 8100
export const WEB_PORT = 5174
export const API_URL = `http://localhost:${API_PORT}`
export const WEB_URL = `http://localhost:${WEB_PORT}`
export const JWT_SECRET = 'e2e-secret'
