import type { ReactNode } from 'react'

// A <label>, so the cell's caption names the input inside it.
export function CondCell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block bg-surface-2 border border-border rounded-md px-2.75 py-2.25">
      <span className="block font-mono text-label tracking-[0.12em] uppercase text-text-mid mb-1.25">
        {label}
      </span>
      {children}
    </label>
  )
}
