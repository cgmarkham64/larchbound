import { useState } from 'react'
import type { Loadout } from '../../../lib/loadouts'
import { MAX_LOADOUT_DESCRIPTION_LENGTH, MAX_LOADOUT_NAME_LENGTH } from '../gear.constants'

interface Props {
  loadout: Loadout
  onRename: (name: string) => void
  onDescribe: (description: string) => void
  onMakeDefault: () => void
  onDelete: () => void
}

const DEFAULT_CLS = 'inline-flex items-center gap-1.5 min-h-9 px-3 rounded-full border text-fine'

// Name and description edit in place and save when you leave the field. Keyed by
// loadout id and saved text in the parent, so switching loadouts — or a save the
// server rejected — starts the boxes from what's actually saved.
export function LoadoutHeader({ loadout, onRename, onDescribe, onMakeDefault, onDelete }: Props) {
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
          maxLength={MAX_LOADOUT_NAME_LENGTH}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          className="bg-transparent border-0 border-b border-solid border-transparent hover:border-border focus:border-border-mid outline-none font-heading text-h2 font-extrabold text-text px-0 py-0.5"
        />
        <input
          aria-label="Loadout description"
          value={description}
          maxLength={MAX_LOADOUT_DESCRIPTION_LENGTH}
          placeholder="What's it for? e.g. 3–5 nights above treeline"
          onChange={(e) => setDescription(e.target.value)}
          onBlur={commitDescription}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          className="bg-transparent border-0 border-b border-solid border-transparent hover:border-border focus:border-border-mid outline-none text-body-sm text-text-mid placeholder:text-text-dim px-0 py-0.5"
        />
      </div>
      <div className="flex gap-2 items-center">
        {/* There's always one default: it moves by making another loadout the default, never by switching it off. */}
        {loadout.isDefault ? (
          <span className={`${DEFAULT_CLS} border-amber-border bg-amber-dim text-amber`}>★ Default for new trips</span>
        ) : (
          <button type="button" onClick={onMakeDefault} className={`${DEFAULT_CLS} border-border text-text-mid hover:text-text cursor-pointer`}>
            ★ Make default
          </button>
        )}
        <button type="button" className="btn btn-danger btn-sm" onClick={onDelete}>Delete</button>
      </div>
    </div>
  )
}
