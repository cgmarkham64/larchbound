// Back + save, at the bottom of each add-gear form.
export function StepFooter({ onBack, saving, submitLabel }: { onBack: () => void; saving: boolean; submitLabel: string }) {
  return (
    <div className="flex justify-between items-center gap-3 flex-wrap pt-3 border-t border-border">
      <button type="button" className="btn btn-ghost" onClick={onBack} disabled={saving}>Back</button>
      <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : submitLabel}</button>
    </div>
  )
}
