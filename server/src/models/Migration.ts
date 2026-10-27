import { Schema, model } from 'mongoose'

// One row per one-off data migration that has finished, so startup can skip
// it instead of re-scanning collections on every restart.
const MigrationSchema = new Schema(
  {
    _id: { type: String, required: true },
    completedAt: { type: Date, required: true },
  },
  { versionKey: false }
)

export const Migration = model('Migration', MigrationSchema)
