import { useAuthStore } from '../store/auth'

/** True when an auth token is present — the same check the index route uses to redirect. */
export function useIsSignedIn() {
  return useAuthStore((s) => s.token !== null)
}
