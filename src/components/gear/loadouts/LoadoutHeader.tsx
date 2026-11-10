import { useState } from 'react'
import type { Loadout } from '../../../lib/loadouts'

interface Props {
  loadout: Loadout
  onRename: (name: string) => void
  onDescribe: (description: string) => void
  onSetDefault: (isDefault: boolean) => void
  onDelete: () => void
}

const NAME_MAX_LENGTH = 80
const DESCRIPTION_MAX_LENGTH = 500

// Name and description edit in place and save when you leave the field. Keyed by
// loadout id in the parent, so switching loadouts starts from the new one's text.
export function LoadoutHeader({ loadout, onRename, onDescribe, onSetDefault, onDelete }: Props) {
  const [name, setName] = useState(loadout.name)
  const [description, setDescription] = useState(loadout.description ?? '')

  function commitName() {
    const trimmed = name.trim()
    if (!trimmed) setName(loadout.name)
    else if (trimmed !== loadout.name) onRename(trimmed)
  }

  function commitDescription() {
    if (description.trim() !== (loadout.description ?? '')) onDescribe(description)
  }

  return (
    <div className="flex justify-between items-start gap-3 flex-wrap">
      <div className="flex-[1_1_240px] min-w-0 flex flex-col">
        <input
          aria-label="Loadout name"
          value={name}
          maxLength={NAME_MAX_LENGTH}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          className="bg-transparent border-0 border-b border-solid border-transparent hover:border-border focus:border-border-mid outline-none font-heading text-h2 font-extrabold text-text px-0 py-0.5"
        />
        <input
          aria-label="Loadout description"
          value={description}
          maxLength={DESCRIPTION_MAX_LENGTH}
          placeholder="What's it for? e.g. 3–5 nights above treeline"
          onChange={(e) => setDescription(e.target.value)}
          onBlur={commitDescription}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          className="bg-transparent border-0 border-b border-solid border-transparent hover:border-border focus:border-border-mid outline-none text-body-sm text-text-mid placeholder:text-text-dim px-0 py-0.5"
        />
      </div>
      <div className="flex gap-2 items-center">
        <button
          type="button"
          aria-pressed={loadout.isDefault}
          onClick={() => onSetDefault(!loadout.isDefault)}
          className={`inline-flex items-center gap-1.5 min-h-9 px-3 rounded-full border text-fine cursor-pointer ${
            loadout.isDefault ? 'border-amber-border bg-amber-dim text-amber' : 'border-border text-text-mid hover:text-text'}`}
        >
          ★ {loadout.isDefault ? 'Default for new trips' : 'Make default'}
        </button>
        <button type="button" className="btn btn-danger btn-sm" onClick={onDelete}>Delete</button>
      </div>
    </div>
  )
}
