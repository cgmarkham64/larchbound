import { Types } from 'mongoose'
import { GearItem } from '../models/GearItem'
import { Loadout } from '../models/Loadout'
import { HttpError, isDuplicateKeyError } from '../utils/routeHelpers'
import type { LoadoutChanges, LoadoutCreate, LoadoutEntryInput } from '../utils/loadoutInput'

type LoadoutDoc = NonNullable<Awaited<ReturnType<typeof findOwnLoadout>>>

/** Every entry must be one of the caller's own closet items. */
async function checkOwnedGear(sub: string, entries: LoadoutEntryInput[]): Promise<void> {
  const ids = entries.map((e) => e.gearItemId)
  if (ids.length === 0) return
  const owned = await GearItem.countDocuments({ _id: { $in: ids }, ownerSub: sub })
  if (owned !== ids.length) throw new HttpError(400, 'Loadouts can only hold gear from your closet')
}

export function listLoadouts(sub: string) {
  return Loadout.find({ ownerSub: sub }).sort({ createdAt: 1 }).lean()
}

function findOwnLoadout(sub: string, loadoutId: string) {
  return Loadout.findOne({ _id: loadoutId, ownerSub: sub })
}

async function requireOwnLoadout(sub: string, loadoutId: string): Promise<LoadoutDoc> {
  const loadout = await findOwnLoadout(sub, loadoutId)
  if (!loadout) throw new HttpError(404, 'Loadout not found')
  return loadout
}

export async function getLoadout(sub: string, loadoutId: string) {
  return (await requireOwnLoadout(sub, loadoutId)).toObject()
}

/** Clears the caller's other default; the unique index catches a race with another request. */
async function saveLoadout(loadout: LoadoutDoc): Promise<void> {
  try {
    await loadout.save()
  } catch (err) {
    if (isDuplicateKeyError(err)) throw new HttpError(409, 'Another loadout just became your default — reload and try again')
    throw err
  }
}

/**
 * Saves `loadout` as the owner's default. The old default is cleared first (the
 * unique index allows only one), and handed back if the save fails — there are no
 * transactions outside Atlas, and a failed save must never leave no default.
 */
async function saveAsDefault(sub: string, loadout: LoadoutDoc): Promise<void> {
  const previous = await Loadout.findOne({ ownerSub: sub, isDefault: true, _id: { $ne: loadout._id } }).select('_id').lean()
  if (previous) await Loadout.updateOne({ _id: previous._id }, { isDefault: false })
  loadout.set('isDefault', true)
  try {
    await saveLoadout(loadout)
  } catch (err) {
    if (previous) await Loadout.updateOne({ _id: previous._id }, { isDefault: true })
    throw err
  }
}

function applyChanges(loadout: LoadoutDoc, { name, description, items }: LoadoutChanges): void {
  if (name !== undefined) loadout.set('name', name)
  if (description !== undefined) loadout.set('description', description ?? undefined)
  if (items !== undefined) loadout.set('items', items)
}

// Anyone with a loadout always has exactly one default — new trips start from it.

/** A person's first loadout is always their default; a later one only if they ask. */
export async function createLoadout(sub: string, input: LoadoutCreate) {
  await checkOwnedGear(sub, input.items ?? [])
  const hasDefault = await Loadout.exists({ ownerSub: sub, isDefault: true })
  const loadout = new Loadout({ ownerSub: sub, name: input.name })
  applyChanges(loadout, input)
  if (!hasDefault || input.isDefault) await saveAsDefault(sub, loadout)
  else await saveLoadout(loadout)
  return loadout.toObject()
}

/** `isDefault: true` moves the default here. The default can't be switched off — another loadout takes it. */
export async function updateLoadout(sub: string, loadoutId: string, changes: LoadoutChanges) {
  const loadout = await requireOwnLoadout(sub, loadoutId)
  if (changes.isDefault === false && loadout.isDefault) {
    throw new HttpError(400, 'You always have a default loadout — make another one the default instead')
  }
  if (changes.items) await checkOwnedGear(sub, changes.items)
  applyChanges(loadout, changes)
  if (changes.isDefault && !loadout.isDefault) await saveAsDefault(sub, loadout)
  else await saveLoadout(loadout)
  return loadout.toObject()
}

/** Deleting the default hands it to the owner's oldest remaining loadout. */
export async function deleteLoadout(sub: string, loadoutId: string): Promise<void> {
  const deleted = await Loadout.findOneAndDelete({ _id: loadoutId, ownerSub: sub }).lean()
  if (!deleted) throw new HttpError(404, 'Loadout not found')
  if (!deleted.isDefault) return
  const oldest = await Loadout.findOne({ ownerSub: sub }).sort({ createdAt: 1 }).select('_id').lean()
  if (oldest) await Loadout.updateOne({ _id: oldest._id }, { isDefault: true })
}

/** When a closet item is deleted, it leaves every loadout too. Returns how many it was in. */
export async function removeGearFromLoadouts(sub: string, gearItemId: string): Promise<number> {
  const { modifiedCount } = await Loadout.updateMany(
    { ownerSub: sub, 'items.gearItemId': gearItemId },
    { $pull: { items: { gearItemId: new Types.ObjectId(gearItemId) } } },
  )
  return modifiedCount
}
