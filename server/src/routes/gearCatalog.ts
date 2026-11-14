import { Router } from 'express'
import { asyncRoute, HttpError } from '../utils/routeHelpers'
import { rejectInvalidId } from '../utils/objectId'
import { createRateLimiter } from '../utils/rateLimit'
import { isPlainObject } from '../utils/isPlainObject'
import { isSuggestionStatus, MAX_PRODUCT_NAME_LENGTH } from '../utils/gearConstants'
import {
  optionalNote, parseAdminProductEdit, parseProductChanges, parseProductFields, requiredText,
} from '../utils/gearProductInput'
import {
  approveSuggestion, checkProductWithAi, countNeedingReview, createProduct, editProduct, listCatalogForAdmin, listSuggestions,
  lookupForCatalog, rejectSuggestion, searchCatalog, suggestChange,
} from '../services/gearCatalogService'
import { requireAdmin } from '../middleware/requireAdmin'

const router = Router()

router.param('id', rejectInvalidId)

const SEARCH_WINDOW_MINUTES = 1
// The add-gear search runs as the person types (debounced client-side).
const SEARCH_MAX_PER_WINDOW = 60
const CATALOG_WRITE_WINDOW_MINUTES = 60
// Generous for someone entering their whole closet; stops a script flooding the shared catalog.
const CATALOG_ADDS_PER_WINDOW = 60
const SUGGESTIONS_PER_WINDOW = 30

const searchLimiter = createRateLimiter({
  windowMinutes: SEARCH_WINDOW_MINUTES,
  max: SEARCH_MAX_PER_WINDOW,
  message: 'Too many searches — try again in a minute',
})

const addLimiter = createRateLimiter({
  windowMinutes: CATALOG_WRITE_WINDOW_MINUTES,
  max: CATALOG_ADDS_PER_WINDOW,
  message: 'Too many catalog additions — try again in an hour',
})

const suggestionLimiter = createRateLimiter({
  windowMinutes: CATALOG_WRITE_WINDOW_MINUTES,
  max: SUGGESTIONS_PER_WINDOW,
  message: 'Too many suggestions — try again in an hour',
})

const HTTP_CONFLICT = 409

function body(req: { body: unknown }): Record<string, unknown> {
  return isPlainObject(req.body) ? req.body : {}
}

// GET /api/gear/catalog?q=mariposa
router.get('/catalog', searchLimiter, asyncRoute(async (req, res) => {
  res.json(await searchCatalog(typeof req.query.q === 'string' ? req.query.q : ''))
}))

// 409 with the likely matches unless `allowNearDuplicates` — an exact match always 409s.
router.post('/catalog', addLimiter, asyncRoute(async (req, res) => {
  const fields = parseProductFields(body(req).product)
  const result = await createProduct(req.user, fields, {
    source: body(req).source === 'ai' ? 'ai' : 'user',
    allowNearDuplicates: body(req).allowNearDuplicates === true,
  })
  if (!result.created) {
    res.status(HTTP_CONFLICT).json({ error: 'This may already be in the catalog', duplicates: result.duplicates })
    return
  }
  res.status(201).json(result.product)
}))

router.post('/catalog/lookup', asyncRoute(async (req, res) => {
  const query = requiredText(body(req).query, 'query', MAX_PRODUCT_NAME_LENGTH)
  res.json(await lookupForCatalog(req.user.sub, query))
}))

router.post('/catalog/:id/suggestions', suggestionLimiter, asyncRoute(async (req, res) => {
  const changes = parseProductChanges(body(req).changes)
  const suggestion = await suggestChange(req.user, req.params.id as string, changes, optionalNote(body(req).note))
  res.status(201).json(suggestion)
}))

// ─── Admin review ─────────────────────────────────────────────────────────────

router.get('/products', requireAdmin, asyncRoute(async (_req, res) => {
  res.json(await listCatalogForAdmin())
}))

// An AI check against the maker's specs — saved on the product, applied by a separate PATCH.
router.post('/catalog/:id/check', requireAdmin, asyncRoute(async (req, res) => {
  res.json(await checkProductWithAi(req.user, req.params.id as string))
}))

// The Catalog tab's badge — one count, not the whole catalog.
router.get('/review-count', requireAdmin, asyncRoute(async (_req, res) => {
  res.json({ needsReview: await countNeedingReview() })
}))

router.patch('/catalog/:id', requireAdmin, asyncRoute(async (req, res) => {
  const { changes, status } = parseAdminProductEdit(req.body)
  res.json(await editProduct(req.params.id as string, changes, status && { status, by: req.user }))
}))

router.get('/suggestions', requireAdmin, asyncRoute(async (req, res) => {
  const { status = 'pending' } = req.query
  if (!isSuggestionStatus(status)) throw new HttpError(400, 'status must be pending, approved or rejected')
  res.json(await listSuggestions(status))
}))

router.post('/suggestions/:id/approve', requireAdmin, asyncRoute(async (req, res) => {
  res.json(await approveSuggestion(req.user.sub, req.params.id as string))
}))

router.post('/suggestions/:id/reject', requireAdmin, asyncRoute(async (req, res) => {
  res.json(await rejectSuggestion(req.user.sub, req.params.id as string, optionalNote(body(req).note)))
}))

export default router
