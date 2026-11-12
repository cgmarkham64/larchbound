// Stable, so it runs only when the alert mounts — not on every render while the person types.
const scrollIntoView = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })

// A dialog's save error. It sits above the form, so it scrolls itself into view — the person is down by the save button.
export function SaveErrorAlert({ error }: { error: string | null }) {
  if (!error) return null
  // Keyed by the message, so a different error scrolls into view again.
  return <p key={error} ref={scrollIntoView} role="alert" className="text-body-sm text-red">{error}</p>
}
