import { Schema } from 'mongoose'

/** An emergency contact, as stored on a UserProfile (usual) or a PlanDepart (this trip only). Validated by utils/contactInput.ts. */
export const EmergencyContactSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    relationship: { type: String },
    phone: { type: String, required: true },
    expectsCheckIn: { type: Boolean, default: false },
  },
  { _id: false }
)
