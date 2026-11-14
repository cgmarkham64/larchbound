import { Schema, model } from 'mongoose'
import {
  AI_CONFIDENCES, GEAR_CATEGORIES, SIDEDNESS, PRODUCT_STATUSES, PRODUCT_SOURCES,
  MAX_PRODUCT_NAME_LENGTH, MAX_BRAND_LENGTH, MAX_LINK_LENGTH, MAX_VARIANT_LABEL_LENGTH,
  MAX_WEIGHT_GRAMS, MAX_VOLUME_LITERS,
} from '../utils/gearConstants'
import { CHECK_VERDICTS } from '../utils/gearCheck'

const weight = { type: Number, min: 0, max: MAX_WEIGHT_GRAMS }

// A size of one product (e.g. a pack's S/M and L/XL), each with its own weight.
// Owned items point at a variant by its _id, so edits must keep existing ids.
const VariantSchema = new Schema({
  label: { type: String, required: true, trim: true, maxlength: MAX_VARIANT_LABEL_LENGTH },
  weightGrams: weight,
})

// One entry in the catalog every LarchBound user shares. Anyone can add a
// product (live at once, unverified); changes to it go through admin review.
// An admin's AI check against the maker's specs. An edit drops the suggestions for the fields it
// touched (all of them on a rename), so what's left still fits the product. Admin-only, so it's
// left out of every query unless asked for with select('+aiCheck').
const AiCheckSchema = new Schema(
  {
    checkedAt: { type: Date, required: true },
    checkedBySub: { type: String, required: true },
    verdict: { type: String, enum: CHECK_VERDICTS, required: true },
    confidence: { type: String, enum: AI_CONFIDENCES, required: true },
    // A ProductChanges, built by compareWithCatalog and re-validated when applied.
    changes: { type: Schema.Types.Mixed, default: {} },
    sources: { type: [{ _id: false, url: String, title: String }], default: [] },
  },
  { _id: false },
)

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
    aiCheck: { type: AiCheckSchema, select: false },
    // Bumped by every edit to the product's fields (not its status), so an AI check that ran
    // through an edit isn't saved over it.
    specsRevision: { type: Number, default: 0 },
  },
  { timestamps: true }
)

export const GearProduct = model('GearProduct', GearProductSchema)
