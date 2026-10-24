import { createRoute, lazyRouteComponent } from '@tanstack/react-router'
import { Route as authenticatedRoute } from './_authenticated'

export const Route = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/plan',
  validateSearch: (search: Record<string, unknown>) => ({
    id:    typeof search.id    === 'string' ? search.id : undefined,
    stage: typeof search.stage === 'number' ? search.stage
         : typeof search.stage === 'string' ? (parseInt(search.stage, 10) || undefined)
         : undefined,
  }),
  component: lazyRouteComponent(() => import('../pages/PlanPage'), 'PlanPage'),
})