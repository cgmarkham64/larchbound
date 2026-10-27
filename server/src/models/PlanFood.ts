import { Schema, model, Types } from 'mongoose'

// One person's Food stage for one trip. Kept out of Trip.planStages so each
// collaborator plans their own food and nobody else can read or overwrite it.
const PlanFoodSchema = new Schema(
  {
    tripId: { type: Types.ObjectId, ref: 'Trip', required: true },
    sub: { type: String, required: true },
    data: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false }
)

PlanFoodSchema.index({ tripId: 1, sub: 1 }, { unique: true })

export const PlanFood = model('PlanFood', PlanFoodSchema)
