import { createRoute, lazyRouteComponent } from '@tanstack/react-router'
import { Route as authenticatedRoute } from './_authenticated'

/** /gear's tabs besides the closet, its default. Catalog is admins only. */
const GEAR_TABS = ['loadouts', 'catalog'] as const
type GearTab = (typeof GEAR_TABS)[number]
const STATUS_FILTERS = ['review', 'verified', 'unverified'] as const

interface GearSearch {
  tab?: GearTab
  /** Catalog: the status filter, so a link can open it filtered — the bell's running count opens 'review'. */
  status?: (typeof STATUS_FILTERS)[number]
  /** Catalog: open this product's review (a suggestion notice links here). */
  product?: string
}

export const Route = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/gear',
  // The closet when absent. Optional, so links to /gear needn't pass it.
  validateSearch: (search: Record<string, unknown>): GearSearch => ({
    tab: GEAR_TABS.find((tab) => tab === search.tab),
    status: STATUS_FILTERS.find((status) => status === search.status),
    product: typeof search.product === 'string' && /^[0-9a-f]{24}$/.test(search.product) ? search.product : undefined,
  }),
  component: lazyRouteComponent(() => import('../pages/GearPage'), 'GearPage'),
})
