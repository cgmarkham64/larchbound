import { Router } from 'express'
import { UserProfile, DEFAULT_PREFERENCES, MACRO_KEYS } from '../models/UserProfile'
import type { UserPreferences } from '../models/UserProfile'
import { asyncRoute, HttpError, formatUserResponse } from '../utils/routeHelpers'
import { contactFields, parseContacts, type EmergencyContact } from '../utils/contactInput'

const router = Router()

const BYTES_PER_KB = 1024
const KB_PER_MB = 1024
const MAX_AVATAR_MB = 5
const MAX_AVATAR_BYTES = MAX_AVATAR_MB * KB_PER_MB * BYTES_PER_KB
const BASE64_TO_BYTES_RATIO = 0.75

const TEMP_TOLERANCE_MIN_F = -100
const TEMP_TOLERANCE_MAX_F = 200
const PERCENT_MIN = 0
const PERCENT_MAX = 100
const WIND_TOLERANCE_MIN_MPH = 0
const WIND_TOLERANCE_MAX_MPH = 300

function validateTimePref(pref: unknown, field: string): void {
  if (!pref || typeof pref !== 'object') throw new HttpError(400, `${field}: must be an object`)
  const p = pref as Record<string, unknown>
  const allowed = new Set(['mode', 'anchor', 'offsetMinutes', 'staticTime'])
  for (const k of Object.keys(p)) {
    if (!allowed.has(k)) throw new HttpError(400, `${field}: unknown key '${k}'`)
  }
  if (p.mode !== 'relative' && p.mode !== 'static') {
    throw new HttpError(400, `${field}.mode: must be 'relative' or 'static'`)
  }
  if (p.mode === 'relative') {
    if (p.anchor !== 'sunrise' && p.anchor !== 'sunset') {
      throw new HttpError(400, `${field}.anchor: must be 'sunrise' or 'sunset' for relative mode`)
    }
    if (typeof p.offsetMinutes !== 'number' || !Number.isInteger(p.offsetMinutes)) {
      throw new HttpError(400, `${field}.offsetMinutes: must be an integer`)
    }
  }
  if (p.mode === 'static') {
    if (typeof p.staticTime !== 'string' || !/^\d{2}:\d{2}$/.test(p.staticTime)) {
      throw new HttpError(400, `${field}.staticTime: must be HH:MM`)
    }
  }
}

function validateWeatherTolerances(t: unknown): void {
  if (!t || typeof t !== 'object') throw new HttpError(400, 'weatherTolerances must be an object')
  const w = t as Record<string, unknown>
  const fields: Array<[string, number, number]> = [
    ['tempCautionF',    TEMP_TOLERANCE_MIN_F, TEMP_TOLERANCE_MAX_F],
    ['tempDelayF',      TEMP_TOLERANCE_MIN_F, TEMP_TOLERANCE_MAX_F],
    ['precipCautionPct', PERCENT_MIN, PERCENT_MAX],
    ['precipDelayPct',   PERCENT_MIN, PERCENT_MAX],
    ['windCautionMph',   WIND_TOLERANCE_MIN_MPH, WIND_TOLERANCE_MAX_MPH],
    ['windDelayMph',     WIND_TOLERANCE_MIN_MPH, WIND_TOLERANCE_MAX_MPH],
  ]
  for (const [field, min, max] of fields) {
    const v = w[field]
    if (v !== null && (typeof v !== 'number' || v < min || v > max)) {
      throw new HttpError(400, `weatherTolerances.${field}: must be a number between ${min} and ${max}, or null`)
    }
  }
}

function validatePreferences(prefs: unknown): asserts prefs is UserPreferences {
  if (!prefs || typeof prefs !== 'object') throw new HttpError(400, 'preferences must be an object')
  const p = prefs as Record<string, unknown>
  const allowed = new Set(['wakeTime', 'onTrailTime', 'campByTime', 'weatherTolerances', 'unitSystem', 'macroTargets'])
  for (const k of Object.keys(p)) {
    if (!allowed.has(k)) throw new HttpError(400, `preferences: unknown key '${k}'`)
  }
  validateTimePref(p.wakeTime, 'wakeTime')
  validateTimePref(p.onTrailTime, 'onTrailTime')
  validateTimePref(p.campByTime, 'campByTime')
  validateWeatherTolerances(p.weatherTolerances)
  if (p.unitSystem !== undefined && p.unitSystem !== 'imperial' && p.unitSystem !== 'metric') {
    throw new HttpError(400, "unitSystem: must be 'imperial' or 'metric'")
  }
  if (p.macroTargets !== undefined) {
    if (typeof p.macroTargets !== 'object' || p.macroTargets === null) {
      throw new HttpError(400, 'macroTargets: must be an object')
    }
    const mt = p.macroTargets as Record<string, unknown>
    const macroKeys: ReadonlySet<string> = new Set(MACRO_KEYS)
    for (const k of Object.keys(mt)) {
      if (!macroKeys.has(k)) throw new HttpError(400, `macroTargets: unknown key '${k}'`)
      if (mt[k] !== undefined && typeof mt[k] !== 'string') throw new HttpError(400, `macroTargets.${k}: must be a string`)
    }
  }
}

// GET /me — syncs name + email from the token into UserProfile on every call,
// then returns the profile (which adds avatarUrl + preferences stored app-side).
router.get('/me', asyncRoute(async (req, res) => {
  const { sub, name, email } = req.user
  let profile = await UserProfile.findOneAndUpdate(
    { sub },
    { $set: { name, email } },
    { upsert: true, returnDocument: 'after' }
  )
  // Lazy migration: backfill preferences for accounts that predate this field
  if (!profile.preferences) {
    profile = (await UserProfile.findOneAndUpdate(
      { sub },
      { $set: { preferences: DEFAULT_PREFERENCES } },
      { returnDocument: 'after' }
    ))!
  }
  // Lazy migration: backfill weatherTolerances for accounts that predate it
  if (profile.preferences && !profile.preferences.weatherTolerances) {
    profile = (await UserProfile.findOneAndUpdate(
      { sub },
      { $set: { 'preferences.weatherTolerances': DEFAULT_PREFERENCES.weatherTolerances } },
      { returnDocument: 'after' }
    ))!
  }
  res.json({ user: formatUserResponse(sub, email, name, profile) })
}))

router.put('/me/avatar', asyncRoute(async (req, res) => {
  const { avatarDataUrl } = req.body
  if (typeof avatarDataUrl !== 'string' || !avatarDataUrl.startsWith('data:image/')) {
    throw new HttpError(400, 'avatarDataUrl must be a valid image data URL')
  }
  // Estimate raw byte size from base64 payload length
  const base64 = avatarDataUrl.split(',')[1] ?? ''
  const rawBytes = Math.ceil(base64.length * BASE64_TO_BYTES_RATIO)
  if (rawBytes > MAX_AVATAR_BYTES) throw new HttpError(413, 'Image exceeds 5 MB limit')
  const { sub, name, email } = req.user
  const profile = await UserProfile.findOneAndUpdate(
    { sub },
    { $set: { avatarUrl: avatarDataUrl, name, email } },
    { upsert: true, returnDocument: 'after' }
  )
  res.json({ user: formatUserResponse(sub, email, name, profile) })
}))

router.delete('/me/avatar', asyncRoute(async (req, res) => {
  const { sub, name, email } = req.user
  const profile = await UserProfile.findOneAndUpdate(
    { sub },
    { $unset: { avatarUrl: '' }, $set: { name, email } },
    { upsert: true, returnDocument: 'after' }
  )
  res.json({ user: formatUserResponse(sub, email, name, profile) })
}))

router.put('/me/preferences', asyncRoute(async (req, res) => {
  const { preferences } = req.body
  validatePreferences(preferences)
  const { sub, name, email } = req.user
  const profile = await UserProfile.findOneAndUpdate(
    { sub },
    { $set: { preferences } },
    { upsert: true, returnDocument: 'after' }
  )
  res.json({ user: formatUserResponse(sub, email, name, profile) })
}))

// Usual emergency contacts — their own endpoint, so they never ride along in the
// profile (which the client keeps in localStorage) or a preferences save.
router.get('/me/contacts', asyncRoute(async (req, res) => {
  const profile = await UserProfile.findOne({ sub: req.user.sub }).select('+emergencyContacts').lean()
  res.json({ contacts: (profile?.emergencyContacts ?? []).map(contactFields) })
}))

router.put('/me/contacts', asyncRoute(async (req, res) => {
  const contacts: EmergencyContact[] = parseContacts((req.body as { contacts?: unknown }).contacts)
  const { sub, name, email } = req.user
  await UserProfile.updateOne({ sub }, { $set: { emergencyContacts: contacts }, $setOnInsert: { name, email } }, { upsert: true })
  res.json({ contacts })
}))

export default router
