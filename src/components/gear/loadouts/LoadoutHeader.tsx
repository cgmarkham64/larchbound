import { useState } from 'react'
import type { Loadout } from '../../../lib/loadouts'
import { MAX_LOADOUT_DESCRIPTION_LENGTH, MAX_LOADOUT_NAME_LENGTH } from '../gear.constants'
import { ICON_LG, IconStar, IconTrash } from '../../icons'

interface Props {
  loadout: Loadout
  onRename: (name: string) => void
  onDescribe: (description: string) => void
  onMakeDefault: () => void
  onDelete: () => void
}

// Icon-only actions on the name's line, so a long name keeps nearly the full width.
const ICON_ACTION_CLS = 'inline-flex items-center justify-center w-8 h-8 rounded-md'
const ICON_BUTTON_CLS = `${ICON_ACTION_CLS} bg-transparent border-0 cursor-pointer text-text-dim transition-colors`
const DEFAULT_LABEL = 'Default for new trips'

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
    <div className="flex flex-col">
      <div className="flex items-center gap-1">
        <input
          aria-label="Loadout name"
          value={name}
          maxLength={MAX_LOADOUT_NAME_LENGTH}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          className="flex-1 min-w-0 bg-transparent border-0 border-b border-solid border-transparent hover:border-border focus:border-border-mid outline-none font-heading text-h2 font-extrabold text-text px-0 py-0.5"
        />
        {/* There's always one default: it moves by making another loadout the default, never by switching it off. */}
        {loadout.isDefault ? (
          <span role="img" aria-label={DEFAULT_LABEL} title={DEFAULT_LABEL} className={`${ICON_ACTION_CLS} text-amber`}>
            <IconStar size={ICON_LG} filled />
          </span>
        ) : (
          <button type="button" onClick={onMakeDefault} aria-label="Make default" title="Make default for new trips" className={`${ICON_BUTTON_CLS} hover:text-amber hover:bg-amber-dim`}>
            <IconStar size={ICON_LG} />
          </button>
        )}
        <button type="button" onClick={onDelete} aria-label="Delete loadout" title="Delete loadout" className={`${ICON_BUTTON_CLS} hover:text-red hover:bg-red-dim`}>
          <IconTrash size={ICON_LG} />
        </button>
      </div>
      <input
        aria-label="Loadout description"
        value={description}
        maxLength={MAX_LOADOUT_DESCRIPTION_LENGTH}
        placeholder="What's it for? e.g. 3–5 nights above treeline"
        onChange={(e) => setDescription(e.target.value)}
        onBlur={commitDescription}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
        className="w-full bg-transparent border-0 border-b border-solid border-transparent hover:border-border focus:border-border-mid outline-none text-body-sm text-text-mid placeholder:text-text-dim px-0 py-0.5"
      />
    </div>
  )
}
