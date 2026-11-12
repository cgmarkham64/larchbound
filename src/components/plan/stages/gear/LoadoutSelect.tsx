import type { Loadout } from '../../../../lib/loadouts'

interface Props {
  loadouts: Loadout[]
  value: string
  onChange: (loadoutId: string) => void
  placeholder: string
}

/** The caller's loadouts to start a pack from, the default starred. */
export function LoadoutSelect({ loadouts, value, onChange, placeholder }: Props) {
  return (
    <>
      <label className="sr-only" htmlFor="pack-loadout">Start from a loadout</label>
      <select id="pack-loadout" value={value} onChange={(e) => onChange(e.target.value)} className="min-h-10 pl-2.5 pr-8 rounded-md border border-border bg-surface-2 text-text text-body-sm">
        <option value="">{placeholder}</option>
        {loadouts.map((l) => <option key={l._id} value={l._id}>{l.name}{l.isDefault ? ' ★' : ''}</option>)}
      </select>
    </>
  )
}
