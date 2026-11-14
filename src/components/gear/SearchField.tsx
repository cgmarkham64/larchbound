import { IconSearch } from '../icons'

// The gear toolbars' search box: grows to fill the row, label read by screen readers only.
export function SearchField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex-[1_1_260px] flex items-center gap-2 min-h-10 px-3 border border-border focus-within:border-border-mid rounded-md bg-surface text-text-dim">
      <IconSearch />
      <span className="sr-only">{label}</span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        className="flex-1 min-w-0 bg-transparent border-none outline-none text-text text-body-sm"
      />
    </label>
  )
}
