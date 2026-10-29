import type { ReactElement, ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, renderHook } from '@testing-library/react'
import { useAuthStore } from '../store/auth'
import type { User } from '../types/auth'

export const TEST_USER: User = { id: 'owner-sub', email: 'owner@example.com', name: 'Olive Owner' }

interface ProviderOptions {
  /** Signed-in user seeded into the auth store; null for signed out. */
  user?: User | null
}

// Retries off so a failed request fails the test straight away; retryDelay 0 so
// a hook that opts back into retries (usePlan) doesn't wait on real backoff.
function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, retryDelay: 0 },
      mutations: { retry: false },
    },
  })
}

function setupProviders({ user = TEST_USER }: ProviderOptions) {
  useAuthStore.setState({ token: user ? 'test-token' : null, user })
  const queryClient = createTestQueryClient()
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
  return { queryClient, wrapper: Wrapper }
}

/** Renders inside a fresh QueryClient with the auth store seeded. */
export function renderWithProviders(ui: ReactElement, options: ProviderOptions = {}) {
  const { queryClient, wrapper } = setupProviders(options)
  return { queryClient, ...render(ui, { wrapper }) }
}

/** renderHook counterpart of renderWithProviders. */
export function renderHookWithProviders<Result>(hook: () => Result, options: ProviderOptions = {}) {
  const { queryClient, wrapper } = setupProviders(options)
  return { queryClient, ...renderHook(hook, { wrapper }) }
}
