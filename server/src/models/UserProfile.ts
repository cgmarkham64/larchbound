import { Schema, model } from 'mongoose'
import { EmergencyContactSchema } from './emergencyContactSchema'
import type { EmergencyContact } from '../utils/contactInput'

export type SunAnchor = 'sunrise' | 'sunset'

export interface TimePreference {
  mode: 'relative' | 'static'
  anchor?: SunAnchor
  offsetMinutes?: number
  staticTime?: string
}

export interface WeatherTolerances {
  tempCautionF: number | null
  tempDelayF: number | null
  precipCautionPct: number | null
  precipDelayPct: number | null
  windCautionMph: number | null
  windDelayMph: number | null
}

export const MACRO_KEYS = ['calories', 'protein', 'fat', 'carbs'] as const

export type MacroKey = (typeof MACRO_KEYS)[number]

export type MacroTargets = Partial<Record<MacroKey, string>>

export interface UserPreferences {
  wakeTime: TimePreference
  onTrailTime: TimePreference
  campByTime: TimePreference
  weatherTolerances: WeatherTolerances
  unitSystem?: 'imperial' | 'metric'
  macroTargets?: MacroTargets
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  wakeTime:           { mode: 'relative', anchor: 'sunrise', offsetMinutes: 0 },
  onTrailTime:        { mode: 'relative', anchor: 'sunrise', offsetMinutes: 60 },
  campByTime:         { mode: 'relative', anchor: 'sunset',  offsetMinutes: -60 },
  weatherTolerances:  { tempCautionF: 45, tempDelayF: 32, precipCautionPct: 40, precipDelayPct: 70, windCautionMph: 30, windDelayMph: 45 },
  unitSystem:         'imperial',
}

export const USER_ROLES = ['user', 'admin'] as const

export type UserRole = (typeof USER_ROLES)[number]

export const ADMIN_ROLE: UserRole = 'admin'

interface IUserProfile {
  sub: string
  name: string
  email: string
  avatarUrl?: string
  preferences?: UserPreferences
  role: UserRole
  emergencyContacts: EmergencyContact[]
}

const UserProfileSchema = new Schema<IUserProfile>(
  {
    sub:      { type: String, required: true, unique: true, index: true },
    name:     { type: String, required: true },
    email:    { type: String, required: true },
    avatarUrl: { type: String },
    preferences: { type: Schema.Types.Mixed, default: () => ({ ...DEFAULT_PREFERENCES }) },
    // Set by hand in Atlas — nothing in the API grants it. Admins review gear catalog changes.
    role: { type: String, enum: USER_ROLES, default: 'user' },
    // Their usual emergency contacts (other people's details): only ever read by
    // GET /api/auth/me/contacts, never returned with the profile.
    emergencyContacts: { type: [EmergencyContactSchema], default: [], select: false },
  },
  { timestamps: true }
)

export const UserProfile = model<IUserProfile>('UserProfile', UserProfileSchema)
