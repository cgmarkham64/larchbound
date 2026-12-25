import { Schema, model, Types } from 'mongoose'
import { EmergencyContactSchema } from './emergencyContactSchema'

const DepartItemSchema = new Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true },
    done: { type: Boolean, required: true },
  },
  { _id: false }
)

// One person's own Depart stage for one trip, like PlanFood and PlanGear: their
// checklist (their phone, their bottles) and how this trip's emergency contacts
// differ from their usual ones. Nobody else on the trip can read it.
const PlanDepartSchema = new Schema(
  {
    tripId: { type: Types.ObjectId, ref: 'Trip', required: true },
    sub: { type: String, required: true },
    // Absent until they first edit their list, so the client keeps showing the defaults.
    items: { type: [DepartItemSchema], default: undefined },
    /** Contacts for this trip only. */
    tripContacts: { type: [EmergencyContactSchema], default: [] },
    /** Usual contacts left off this trip. */
    hiddenContactIds: { type: [String], default: [] },
  },
  { timestamps: true }
)

PlanDepartSchema.index({ tripId: 1, sub: 1 }, { unique: true })

export const PlanDepart = model('PlanDepart', PlanDepartSchema)
