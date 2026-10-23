import { Router } from 'express'
import { asyncRoute, HttpError } from '../utils/routeHelpers'
import { scanJournalImage, ScanParseError } from '../services/scanService'
import { withAiQuota } from '../services/aiUsageService'

const router = Router()

type ScanOutcome =
  | { ok: true; result: Awaited<ReturnType<typeof scanJournalImage>> }
  | { ok: false; error: ScanParseError }

// The model ran even when its output didn't parse, so a parse failure resolves
// (staying charged) rather than throwing (which would refund the quota slot).
async function scanOrParseError(imageBase64: string, mediaType?: string): Promise<ScanOutcome> {
  try {
    return { ok: true, result: await scanJournalImage(imageBase64, mediaType) }
  } catch (err) {
    if (err instanceof ScanParseError) return { ok: false, error: err }
    throw err
  }
}

router.post('/', asyncRoute(async (req, res) => {
  const { imageBase64, mediaType } = req.body as { imageBase64?: string; mediaType?: string }
  if (!imageBase64) throw new HttpError(400, 'imageBase64 is required')

  const outcome = await withAiQuota(req.user.sub, undefined, () => scanOrParseError(imageBase64, mediaType))
  if (!outcome.ok) {
    res.status(422).json({ error: outcome.error.message, raw: outcome.error.raw })
    return
  }
  res.json(outcome.result)
}))

export default router
