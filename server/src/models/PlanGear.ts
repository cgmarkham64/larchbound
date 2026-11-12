import { Schema, model, Types } from 'mongoose'
import {
  GEAR_CATEGORIES, GEAR_USES, SIDEDNESS,
  MAX_PRODUCT_NAME_LENGTH, MAX_BRAND_LENGTH, MAX_WEIGHT_GRAMS, MAX_LOADOUT_QTY, MAX_LOADOUT_NAME_LENGTH,
  MAX_VOLUME_LITERS, MAX_WATER_LITERS, DEFAULT_WATER_LITERS,
} from '../utils/gearConstants'

// One closet item packed for this trip. Name, category and weight are copied in
// when it's packed, so later closet edits never rewrite a trip's record.
const PackedItemSchema = new Schema(
  {
    gearItemId: { type: Types.ObjectId, ref: 'GearItem', required: true },
    name: { type: String, required: true, maxlength: MAX_PRODUCT_NAME_LENGTH },
    brand: { type: String, maxlength: MAX_BRAND_LENGTH },
    category: { type: String, enum: GEAR_CATEGORIES, required: true },
    sidedness: { type: String, enum: SIDEDNESS },
    // The catalog product's volume — for water containers, how much they hold.
    volumeL: { type: Number, min: 0, max: MAX_VOLUME_LITERS },
    weightGrams: { type: Number, min: 0, max: MAX_WEIGHT_GRAMS },
    qty: { type: Number, min: 1, max: MAX_LOADOUT_QTY, default: 1 },
    use: { type: String, enum: GEAR_USES, required: true },
    // Packed for this trip only, not part of the loadout it started from.
    addedForTrip: { type: Boolean, default: false },
    // From the loadout but staying home this time — listed, not weighed.
    leftHome: { type: Boolean, default: false },
  },
  { _id: false }
)

// One person's pack for one trip, like PlanFood. Partners only ever see its
// totals (GET /api/trips/:id/gear/party), never the items.
const PlanGearSchema = new Schema(
  {
    tripId: { type: Types.ObjectId, ref: 'Trip', required: true },
    sub: { type: String, required: true },
    sourceLoadoutId: { type: Types.ObjectId, ref: 'Loadout' },
    sourceLoadoutName: { type: String, maxlength: MAX_LOADOUT_NAME_LENGTH },
    items: { type: [PackedItemSchema], default: [] },
    // The most water they'll carry at once — counted on their back at 1 kg a liter.
    waterLiters: { type: Number, min: 0, max: MAX_WATER_LITERS, default: DEFAULT_WATER_LITERS },
    // Set once its owner has opened the Gear stage or changed the pack. A copy
    // made automatically from the default loadout isn't reviewed yet.
    reviewed: { type: Boolean, default: false },
  },
  { timestamps: true }
)

PlanGearSchema.index({ tripId: 1, sub: 1 }, { unique: true })

export const PlanGear = model('PlanGear', PlanGearSchema)
