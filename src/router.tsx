import { createRouter } from '@tanstack/react-router'
import { Route as rootRoute } from './routes/__root'
import { Route as authenticatedRoute } from './routes/_authenticated'
import { Route as indexRoute } from './routes/index'
import { Route as tripsRoute } from './routes/trips'
import { Route as loginRoute } from './routes/login'
import { Route as registerRoute } from './routes/register'
import { Route as mapRoute } from './routes/map'
import { Route as photosRoute } from './routes/photos'
import { Route as gearRoute } from './routes/gear'
import { Route as planRoute } from './routes/plan'
import { NotFoundPage } from './pages/NotFoundPage'

const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  registerRoute,
  authenticatedRoute.addChildren([tripsRoute, planRoute, mapRoute, photosRoute, gearRoute]),
])

export const router = createRouter({ routeTree, defaultNotFoundComponent: NotFoundPage })

declare module '@tanstack/history' {
  interface HistoryState {
    /** Lets a signed-in user view the landing page instead of being redirected to /trips */
    showLanding?: boolean
  }
}

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
