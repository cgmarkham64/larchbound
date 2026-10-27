import { createRoute, redirect } from '@tanstack/react-router'
import { Route as rootRoute } from './__root'
import { useAuthStore } from '../store/auth'
import { LandingPage } from '../pages/LandingPage'

/**
 * Public landing page at the bare domain. Signed-in users go straight to their trips, unless
 * they asked for the landing page with `?home` (the nav-rail logo links to `/?home=true`).
 * It's a search param rather than history state so it survives hash links, reloads and new tabs.
 */
export const Route = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch: (search: Record<string, unknown>): { home?: true } =>
    search.home === true || search.home === 'true' ? { home: true } : {},
  beforeLoad: ({ search }) => {
    if (useAuthStore.getState().token && !search.home) throw redirect({ to: '/trips' })
  },
  component: LandingPage,
})
