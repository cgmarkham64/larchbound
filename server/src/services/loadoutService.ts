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
async function clearOtherDefaults(sub: string, keepId: Types.ObjectId): Promise<void> {
  await Loadout.updateMany({ ownerSub: sub, isDefault: true, _id: { $ne: keepId } }, { isDefault: false })
}

async function saveLoadout(loadout: LoadoutDoc): Promise<void> {
  try {
    await loadout.save()
  } catch (err) {
    if (isDuplicateKeyError(err)) throw new HttpError(409, 'Another loadout just became your default — reload and try again')
    throw err
  }
}

function applyChanges(loadout: LoadoutDoc, { name, description, items }: LoadoutChanges): void {
  if (name !== undefined) loadout.set('name', name)
  if (description !== undefined) loadout.set('description', description ?? undefined)
  if (items !== undefined) loadout.set('items', items)
}

/** A person's first loadout becomes their default, unless they say otherwise. */
export async function createLoadout(sub: string, input: LoadoutCreate) {
  await checkOwnedGear(sub, input.items ?? [])
  const isDefault = input.isDefault ?? !(await Loadout.exists({ ownerSub: sub, isDefault: true }))
  const loadout = new Loadout({ ownerSub: sub, name: input.name, isDefault })
  applyChanges(loadout, input)
  if (isDefault) await clearOtherDefaults(sub, loadout._id)
  await saveLoadout(loadout)
  return loadout.toObject()
}

export async function updateLoadout(sub: string, loadoutId: string, changes: LoadoutChanges) {
  const loadout = await requireOwnLoadout(sub, loadoutId)
  if (changes.items) await checkOwnedGear(sub, changes.items)
  applyChanges(loadout, changes)
  if (changes.isDefault !== undefined) loadout.set('isDefault', changes.isDefault)
  if (changes.isDefault) await clearOtherDefaults(sub, loadout._id)
  await saveLoadout(loadout)
  return loadout.toObject()
}

export async function deleteLoadout(sub: string, loadoutId: string): Promise<void> {
  const { deletedCount } = await Loadout.deleteOne({ _id: loadoutId, ownerSub: sub })
  if (deletedCount === 0) throw new HttpError(404, 'Loadout not found')
}

/** When a closet item is deleted, it leaves every loadout too. Returns how many it was in. */
export async function removeGearFromLoadouts(sub: string, gearItemId: string): Promise<number> {
  const { modifiedCount } = await Loadout.updateMany(
    { ownerSub: sub, 'items.gearItemId': gearItemId },
    { $pull: { items: { gearItemId: new Types.ObjectId(gearItemId) } } },
  )
  return modifiedCount
}
