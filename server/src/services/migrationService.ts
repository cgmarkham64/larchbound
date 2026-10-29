import { Migration } from '../models/Migration'

/**
 * Runs a one-off startup migration unless its `migrations` marker row exists,
 * then writes the marker. Returns how many documents it changed (0 if skipped).
 */
export async function runOnce(id: string, migrate: () => Promise<number>): Promise<number> {
  if (await Migration.exists({ _id: id })) return 0
  const changed = await migrate()
  await Migration.create({ _id: id, completedAt: new Date() })
  return changed
}
