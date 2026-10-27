import { createRoute, Outlet, redirect } from '@tanstack/react-router'
import { Route as rootRoute } from './__root'
import { useAuthStore } from '../store/auth'
import { AppShell } from '../components/layout/AppShell'
import { keycloak, LOCAL_AUTH } from '../lib/keycloak'

export const Route = createRoute({
  getParentRoute: () => rootRoute,
  id: '_authenticated',
  beforeLoad: async () => {
    const { token } = useAuthStore.getState()
    if (!token) {
      if (LOCAL_AUTH) {
        throw redirect({ to: '/login' })
      } else {
        await keycloak.login()
        // keycloak.login() triggers a browser redirect and never resolves
      }
    }
  },
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
})