import { Schema, model } from 'mongoose'
import { GEAR_USES, MAX_LOADOUT_NAME_LENGTH, MAX_LOADOUT_DESCRIPTION_LENGTH, MAX_LOADOUT_QTY } from '../utils/gearConstants'

// One closet item in a loadout. `use` starts as the item's defaultUse but can
// differ per loadout (a puffy worn on a day hike, carried on an overnight).
const LoadoutEntrySchema = new Schema(
  {
    gearItemId: { type: Schema.Types.ObjectId, ref: 'GearItem', required: true },
    qty: { type: Number, min: 1, max: MAX_LOADOUT_QTY, default: 1 },
    use: { type: String, enum: GEAR_USES, required: true },
  },
  { _id: false }
)

// A named set of the owner's closet items. A trip copies one when it's picked
// (Gear rebuild phase 4), so editing a loadout never changes a past trip.
const LoadoutSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: MAX_LOADOUT_NAME_LENGTH },
    description: { type: String, maxlength: MAX_LOADOUT_DESCRIPTION_LENGTH },
    ownerSub: { type: String, required: true, index: true },
    // The one new trips start from.
    isDefault: { type: Boolean, default: false },
    items: { type: [LoadoutEntrySchema], default: [] },
  },
  { timestamps: true }
)

// At most one default per person.
LoadoutSchema.index({ ownerSub: 1 }, { unique: true, partialFilterExpression: { isDefault: true }, name: 'one_default_per_owner' })

export const Loadout = model('Loadout', LoadoutSchema)
