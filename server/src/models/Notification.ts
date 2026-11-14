import { Schema, model } from 'mongoose'

const TRIP_NOTIFICATION_TYPES = ['trip_share_invite', 'invite_accepted', 'invite_declined']
/** To each admin: someone suggested a correction to a catalog product. Deleted once any admin reviews it. */
export const GEAR_SUGGESTION_NOTICE = 'gear_suggestion'
/** To each admin: one running count of unverified catalog products. Deleted when none are left. */
export const GEAR_UNVERIFIED_NOTICE = 'gear_unverified'

function isTripNotification(this: { type: string }) {
  return TRIP_NOTIFICATION_TYPES.includes(this.type)
}

const NotificationSchema = new Schema(
  {
    toSub:     { type: String, required: true, index: true },
    fromSub:   { type: String, required: true },
    fromName:  { type: String, required: true },
    type:      { type: String, enum: [...TRIP_NOTIFICATION_TYPES, GEAR_SUGGESTION_NOTICE, GEAR_UNVERIFIED_NOTICE], required: true },
    tripId:    { type: String, required: isTripNotification },
    tripTitle: { type: String, required: isTripNotification },
    read:      { type: Boolean, default: false },
    // Trip notifications only — set explicitly, so gear notices never count as a pending invite.
    status:    { type: String, enum: ['pending', 'accepted', 'declined'] },
    role:      { type: String, enum: ['read', 'edit'] },
    suggestionId: { type: Schema.Types.ObjectId, ref: 'GearSuggestion', index: { sparse: true } },
    /** The product a suggestion is for — the bell opens its review. */
    productId: { type: Schema.Types.ObjectId, ref: 'GearProduct' },
    /** The product a suggestion is for, as "Brand Name". */
    subject:   String,
    /** How many products are waiting, on the running unverified notice. */
    count:     Number,
  },
  { timestamps: true }
)

// One running unverified notice per admin.
NotificationSchema.index({ toSub: 1, type: 1 }, { unique: true, partialFilterExpression: { type: GEAR_UNVERIFIED_NOTICE } })

export const Notification = model('Notification', NotificationSchema)
