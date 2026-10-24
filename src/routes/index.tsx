import { createRoute, redirect } from '@tanstack/react-router'
import { Route as rootRoute } from './__root'
import { useAuthStore } from '../store/auth'
import { LandingPage } from '../pages/LandingPage'

/** Public landing page at the bare domain; signed-in users go straight to their trips. */
export const Route = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: () => {
    if (useAuthStore.getState().token) throw redirect({ to: '/trips' })
  },
  component: LandingPage,
})
