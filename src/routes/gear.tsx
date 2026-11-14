import { createRoute, lazyRouteComponent } from '@tanstack/react-router'
import { Route as authenticatedRoute } from './_authenticated'

export const Route = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/gear',
  // The closet when absent. Optional, so links to /gear needn't pass it.
  validateSearch: (search: Record<string, unknown>): { tab?: 'loadouts' | 'review' } => ({
    tab: search.tab === 'loadouts' || search.tab === 'review' ? search.tab : undefined,
  }),
  component: lazyRouteComponent(() => import('../pages/GearPage'), 'GearPage'),
})
