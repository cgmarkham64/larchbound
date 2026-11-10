import { Schema, model } from 'mongoose'
import { SUGGESTION_STATUSES, MAX_NOTE_LENGTH } from '../utils/gearConstants'

// A user's proposed correction to a catalog product. An admin approves it
// (applied to the product for everyone) or rejects it.
const GearSuggestionSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'GearProduct', required: true, index: true },
    sub: { type: String, required: true },
    // Validated by parseProductChanges on the way in, and again when applied.
    changes: { type: Schema.Types.Mixed, required: true },
    note: { type: String, maxlength: MAX_NOTE_LENGTH },
    status: { type: String, enum: SUGGESTION_STATUSES, default: 'pending', index: true },
    reviewedBySub: String,
    reviewNote: { type: String, maxlength: MAX_NOTE_LENGTH },
  },
  { timestamps: true }
)

export const GearSuggestion = model('GearSuggestion', GearSuggestionSchema)
