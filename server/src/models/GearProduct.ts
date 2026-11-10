import { Schema, model } from 'mongoose'
import {
  GEAR_CATEGORIES, SIDEDNESS, PRODUCT_STATUSES, PRODUCT_SOURCES,
  MAX_PRODUCT_NAME_LENGTH, MAX_BRAND_LENGTH, MAX_LINK_LENGTH, MAX_VARIANT_LABEL_LENGTH,
  MAX_WEIGHT_GRAMS, MAX_VOLUME_LITERS,
} from '../utils/gearConstants'

const weight = { type: Number, min: 0, max: MAX_WEIGHT_GRAMS }

// A size of one product (e.g. a pack's S/M and L/XL), each with its own weight.
// Owned items point at a variant by its _id, so edits must keep existing ids.
const VariantSchema = new Schema({
  label: { type: String, required: true, trim: true, maxlength: MAX_VARIANT_LABEL_LENGTH },
  weightGrams: weight,
})

// One entry in the catalog every LarchBound user shares. Anyone can add a
// product (live at once, unverified); changes to it go through admin review.
const GearProductSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: MAX_PRODUCT_NAME_LENGTH },
    brand: { type: String, required: true, trim: true, maxlength: MAX_BRAND_LENGTH },
    category: { type: String, required: true, enum: GEAR_CATEGORIES },
    // Derived from brand + name by gearKeys.ts — kept in step by gearCatalogService.
    brandKey: { type: String, required: true, index: true },
    searchKey: { type: String, required: true, unique: true },
    link: { type: String, maxlength: MAX_LINK_LENGTH },
    weightGrams: weight,
    variants: { type: [VariantSchema], default: [] },
    sidedness: { type: String, enum: SIDEDNESS },
    volumeL: { type: Number, min: 0, max: MAX_VOLUME_LITERS },
    status: { type: String, enum: PRODUCT_STATUSES, default: 'unverified', index: true },
    source: { type: String, enum: PRODUCT_SOURCES, default: 'user' },
    createdBySub: { type: String, required: true },
  },
  { timestamps: true }
)

export const GearProduct = model('GearProduct', GearProductSchema)
