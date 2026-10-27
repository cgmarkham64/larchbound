import { createRoute, redirect } from '@tanstack/react-router'
import { Route as rootRoute } from './__root'
import { useAuthStore } from '../store/auth'
import { LandingPage } from '../pages/LandingPage'

/**
 * Public landing page at the bare domain. Signed-in users go straight to their trips, unless
 * they navigated here on purpose (the nav-rail logo sets `showLanding` in history state).
 */
export const Route = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: ({ location }) => {
    if (useAuthStore.getState().token && !location.state.showLanding) throw redirect({ to: '/trips' })
  },
  component: LandingPage,
})
