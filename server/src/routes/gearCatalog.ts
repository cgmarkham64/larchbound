import { Router } from 'express'
import { asyncRoute, HttpError } from '../utils/routeHelpers'
import { rejectInvalidId } from '../utils/objectId'
import { createRateLimiter } from '../utils/rateLimit'
import { isPlainObject } from '../utils/isPlainObject'
import { isProductStatus, isSuggestionStatus, MAX_PRODUCT_NAME_LENGTH } from '../utils/gearConstants'
import {
  optionalNote, parseAdminProductEdit, parseProductChanges, parseProductFields, requiredText,
} from '../utils/gearProductInput'
import {
  approveSuggestion, createProduct, editProduct, findNearDuplicates, listSuggestions,
  rejectSuggestion, searchCatalog, suggestChange,
} from '../services/gearCatalogService'
import { lookupGearProduct } from '../services/gearLookupService'
import { withAiQuota } from '../services/aiUsageService'
import { requireAdmin } from '../middleware/requireAdmin'

const router = Router()

router.param('id', rejectInvalidId)

// The add-gear search runs as the person types (debounced client-side).
const SEARCH_WINDOW_MINUTES = 1
const SEARCH_MAX_PER_WINDOW = 60

const searchLimiter = createRateLimiter({
  windowMinutes: SEARCH_WINDOW_MINUTES,
  max: SEARCH_MAX_PER_WINDOW,
  message: 'Too many searches — try again in a minute',
})

const HTTP_CONFLICT = 409

function body(req: { body: unknown }): Record<string, unknown> {
  return isPlainObject(req.body) ? req.body : {}
}

// GET /api/gear/catalog?q=mariposa[&status=unverified]
router.get('/catalog', searchLimiter, asyncRoute(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : ''
  const status = isProductStatus(req.query.status) ? req.query.status : undefined
  res.json(await searchCatalog(q, status))
}))

// 409 with the likely matches unless `allowNearDuplicates` — an exact match always 409s.
router.post('/catalog', asyncRoute(async (req, res) => {
  const fields = parseProductFields(body(req).product)
  const result = await createProduct(req.user.sub, fields, {
    source: body(req).source === 'ai' ? 'ai' : 'user',
    allowNearDuplicates: body(req).allowNearDuplicates === true,
  })
  if (!result.created) {
    res.status(HTTP_CONFLICT).json({ error: 'This may already be in the catalog', duplicates: result.duplicates })
    return
  }
  res.status(201).json(result.product)
}))

// AI pre-fill for something the search didn't find, plus same-brand look-alikes already in the catalog.
router.post('/catalog/lookup', asyncRoute(async (req, res) => {
  const query = requiredText(body(req).query, 'query', MAX_PRODUCT_NAME_LENGTH)
  const lookup = await withAiQuota(req.user.sub, undefined, () => lookupGearProduct(query))
  const { brand, name } = lookup.product
  const duplicates = brand && name ? await findNearDuplicates(brand, name) : []
  res.json({ ...lookup, duplicates })
}))

router.post('/catalog/:id/suggestions', asyncRoute(async (req, res) => {
  const changes = parseProductChanges(body(req).changes)
  const suggestion = await suggestChange(req.user.sub, req.params.id as string, changes, optionalNote(body(req).note))
  res.status(201).json(suggestion)
}))

// ─── Admin review ─────────────────────────────────────────────────────────────

router.patch('/catalog/:id', requireAdmin, asyncRoute(async (req, res) => {
  const { changes, status } = parseAdminProductEdit(req.body)
  res.json(await editProduct(req.params.id as string, changes, status))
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
