import { useState } from 'react'
import { IconPlus, ICON_SM } from '../../../icons'
import { MAX_ITEM_LENGTH } from './departChecklist.helpers'

interface Props {
  onAdd: (text: string) => void
  /** Names the list, for the input's label. */
  listName: string
}

const LINK_CLS = 'inline-flex items-center gap-1.5 mt-1 py-1 bg-transparent border-none cursor-pointer font-heading text-label font-bold tracking-[0.08em] uppercase text-text-dim hover:text-amber transition-colors'

/** "+ Add item" until clicked; then a box that stays open for the next item. Escape, or leaving it empty, closes it. */
export function AddItemForm({ onAdd, listName }: Props) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={LINK_CLS}>
        <IconPlus size={ICON_SM} /> Add item
      </button>
    )
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    onAdd(text)
    setText('')
  }
  function close() { setOpen(false); setText('') }

  return (
    <form onSubmit={submit} className="flex gap-2 mt-1.5 p-1 bg-bg border border-border rounded-lg">
      <input
        autoFocus
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => { if (e.key === 'Escape') close() }}
        onBlur={() => { if (!text.trim()) close() }}
        maxLength={MAX_ITEM_LENGTH}
        placeholder="Add an item…"
        aria-label={`New item: ${listName}`}
        className="flex-1 bg-transparent border-none text-body-sm text-text outline-none px-2.5 py-1.5 placeholder:text-text-dim"
      />
      <button
        type="submit"
        disabled={!text.trim()}
        className="font-heading text-caption font-bold tracking-[0.08em] uppercase px-3 py-1.5 border-l border-border text-amber bg-transparent hover:bg-amber-dim transition-colors cursor-pointer rounded-r disabled:opacity-40 disabled:cursor-not-allowed"
      >
        Add
      </button>
    </form>
  )
}
