import { Schema, model } from 'mongoose'
import {
  GEAR_CATEGORIES, GEAR_USES,
  MAX_PRODUCT_NAME_LENGTH, MAX_BRAND_LENGTH, MAX_WEIGHT_GRAMS, MAX_NOTE_LENGTH, MAX_COLOR_LENGTH,
} from '../utils/gearConstants'

// What the owner sees in place of the catalog's values. A homemade item (no
// productId) keeps its name and category here; any item can override weight.
const OverridesSchema = new Schema(
  {
    name: { type: String, trim: true, maxlength: MAX_PRODUCT_NAME_LENGTH },
    brand: { type: String, trim: true, maxlength: MAX_BRAND_LENGTH },
    category: { type: String, enum: GEAR_CATEGORIES },
    weightGrams: { type: Number, min: 0, max: MAX_WEIGHT_GRAMS },
  },
  { _id: false }
)

// One thing a user owns — their "closet". Points at a catalog product (and size)
// unless it's homemade, which stays private to its owner.
const GearItemSchema = new Schema(
  {
    ownerSub: { type: String, required: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: 'GearProduct' },
    variantId: { type: Schema.Types.ObjectId },
    overrides: { type: OverridesSchema, default: () => ({}) },
    color: { type: String, trim: true, maxlength: MAX_COLOR_LENGTH },
    notes: { type: String, maxlength: MAX_NOTE_LENGTH },
    purchaseDate: Date,
    // S3 object key, once photo uploads exist; the client falls back to the category icon.
    photoKey: String,
    defaultUse: { type: String, enum: GEAR_USES, default: 'carried' },
    retired: { type: Boolean, default: false },
  },
  { timestamps: true, minimize: false }
)

export const GearItem = model('GearItem', GearItemSchema)
