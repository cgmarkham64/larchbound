import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from '@tanstack/react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './index.css'
import { router } from './router'
import { keycloak, LOCAL_AUTH } from './lib/keycloak'
import { useAuthStore } from './store/auth'
import { getMe } from './lib/auth'
import { BootError } from './components/ui/BootError'
import { clearCacheOnUserChange } from './lib/clearCacheOnUserChange'
import { installGlobalErrorHandlers, reactRootErrorOptions } from './lib/errorReporting'

const queryClient = new QueryClient()
clearCacheOnUserChange(queryClient, useAuthStore)
const TOKEN_REFRESH_MIN_VALIDITY_SEC = 30

async function initAuth() {
  if (LOCAL_AUTH) {
    // Validate persisted token against the API; clear if expired
    const { token } = useAuthStore.getState()
    if (token) {
      try {
        const user = await getMe()
        useAuthStore.getState().setAuth(token, user)
      } catch {
        useAuthStore.getState().clearAuth()
      }
    }
  } else {
    const authenticated = await keycloak.init({
      onLoad: 'check-sso',
      silentCheckSsoRedirectUri: `${window.location.origin}/silent-check-sso.html`,
      pkceMethod: 'S256',
    })

    if (authenticated && keycloak.token && keycloak.tokenParsed) {
      const parsed = keycloak.tokenParsed
      const { setAuth } = useAuthStore.getState()

      setAuth(keycloak.token, {
        id: parsed.sub ?? '',
        email: parsed.email ?? '',
        name: (parsed.name ?? parsed.preferred_username) ?? '',
        avatarUrl: undefined,
      })

      try {
        const user = await getMe()
        setAuth(keycloak.token, user)
      } catch {
        // avatarUrl stays null; non-fatal
      }
    } else {
      useAuthStore.getState().clearAuth()
    }

    keycloak.onTokenExpired = async () => {
      try {
        await keycloak.updateToken(TOKEN_REFRESH_MIN_VALIDITY_SEC)
        const { user, setAuth } = useAuthStore.getState()
        if (keycloak.token && user) setAuth(keycloak.token, user)
      } catch {
        useAuthStore.getState().clearAuth()
        keycloak.logout()
      }
    }
  }
}

async function bootstrap() {
  installGlobalErrorHandlers()
  const root = createRoot(document.getElementById('root')!, reactRootErrorOptions)
  try {
    await initAuth()
  } catch (err) {
    // Without this the boot splash would pulse forever (e.g. Keycloak unreachable).
    console.error('LarchBound failed to start', err)
    root.render(<BootError />)
    return
  }

  root.render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>
  )
}

bootstrap()