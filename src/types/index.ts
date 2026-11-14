// ─── Gear ────────────────────────────────────────────────────────────────────

// Mirrors GEAR_CATEGORIES in server/src/utils/gearConstants.ts — the server
// rejects anything else. Order is the closet's display order. The response
// shapes (catalog products, closet items) are Zod-inferred in src/lib/gear.ts.
export const GEAR_CATEGORIES = [
  'pack', 'shelter', 'sleep', 'kitchen', 'water', 'food-storage',
  'clothing', 'footwear', 'traction', 'poles', 'navigation', 'electronics',
  'first-aid', 'hygiene', 'tools', 'other',
] as const

export type GearCategory = (typeof GEAR_CATEGORIES)[number]

/** How an owned item usually travels: carried counts toward base weight; worn and consumable don't. */
export const GEAR_USES = ['carried', 'worn', 'consumable'] as const

export type GearUse = (typeof GEAR_USES)[number]

// ─── Photos ──────────────────────────────────────────────────────────────────

export interface Photo {
  id: string
  tripId?: string
  journalDayId?: string
  url: string
  thumbnailUrl?: string
  filename: string
  caption?: string
  // From EXIF
  takenAt?: string
  latitude?: number
  longitude?: number
  altitudeM?: number
  cameraMake?: string
  cameraModel?: string
  createdAt: string
}

// ─── Journal ─────────────────────────────────────────────────────────────────

export interface JournalDay {
  _id: string
  tripId: string
  date: string // ISO date string, e.g. "2024-08-12T00:00:00.000Z"
  dayNumber: number
  title?: string
  body: string
  milesCovered?: number
  elevationGainFt?: number
  weatherNotes?: string
  tempLowF?: number
  tempHighF?: number
  wakeActual?: string
  onTrailActual?: string
  campActual?: string
  wildlife?: string[]
  companions?: string[]
  photos?: Photo[]
}

// ─── Notifications ───────────────────────────────────────────────────────────

export type NotificationType =
  | 'trip_share_invite' | 'invite_accepted' | 'invite_declined'
  // Admins only: a catalog suggestion to review / the running count of unverified products.
  | 'gear_suggestion' | 'gear_unverified'
export type NotificationStatus = 'pending' | 'accepted' | 'declined'

export interface AppNotification {
  _id: string
  toSub: string
  fromSub: string
  fromName: string
  type: NotificationType
  /** Trip notifications only. */
  tripId?: string
  tripTitle?: string
  read: boolean
  /** Trip notifications only. */
  status?: NotificationStatus
  /** gear_suggestion: the product it'd change. */
  productId?: string
  /** gear_suggestion: the product, as "Brand Name". */
  subject?: string
  /** gear_unverified: how many products are waiting. */
  count?: number
  createdAt: string
  updatedAt: string
}

// ─── GPX ─────────────────────────────────────────────────────────────────────

export interface GpxTrack {
  type: 'LineString'
  coordinates: [number, number, number][] // [lon, lat, ele]
}

export interface GpxTrackEntry {
  id: string // stable client-generated id (Date.now().toString())
  label: string // e.g. "Day 1", "Day 2"
  track: GpxTrack
  firstTimestamp?: string // ISO 8601 timestamp of the first track point, used to order tracks
}

// ─── Waypoints ───────────────────────────────────────────────────────────────

// Mirrored by WAYPOINT_TYPES in server/src/utils/waypoints.ts, which rejects any other type.
export const WAYPOINT_TYPES = [
  'campsite', 'wildlife', 'viewpoint', 'no-water', 'some-water', 'lots-of-water', 'resupply', 'other',
] as const

export type WaypointType = (typeof WAYPOINT_TYPES)[number]

export interface Waypoint {
  id: string
  type: WaypointType
  label: string
  lat: number
  lon: number
  notes?: string
  photoId?: string // for future photo linkage
}

// ─── Trip ────────────────────────────────────────────────────────────────────

export interface Trip {
  _id: string
  title: string
  description?: string
  startDate: string
  endDate: string
  location: string
  distanceMiles?: number
  elevationGainFt?: number
  gpxFileUrl?: string
  gpxPlanned?: GpxTrack
  gpxTracks?: GpxTrackEntry[]
  waypoints?: Waypoint[]
  coverPhotoId?: string
  status?: 'planning' | 'ready' | 'on-trail' | 'wrap-up' | 'complete'
  planStages?: Record<string, unknown>
  ownerSub?: string
  ownerName?: string
  sharedWith?: { sub: string; name: string; role?: 'read' | 'edit' }[]
  /** Invites the owner has sent that aren't accepted yet — only returned to the owner. */
  pendingInvites?: { sub: string; name: string; role?: 'read' | 'edit' }[]
  journalDays?: JournalDay[]
  photos?: Photo[]
  createdAt: string
  updatedAt: string
}
