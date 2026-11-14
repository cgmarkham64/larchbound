import { useState } from 'react'
import type { AiCheck, CatalogProduct } from '../../../lib/gearReview'
import { relativeTime } from '../../../lib/dates'
import { isSafeExternalUrl } from '../../../lib/utils'
import { useCheckCatalogProduct, useEditCatalogProduct } from '../../../hooks/useGearReview'
import { useUnitSystem } from '../../../hooks/useUnitSystem'
import { IconSparkle } from '../../icons'
import { MoonLoader } from '../../ui/MoonLoader'
import { SaveErrorAlert } from '../SaveErrorAlert'
import { useSaveError } from '../useSaveError'
import { changeGroups, pickChanges, sourceLabel, type ChangeGroup, type ChangeKey } from './aiCheck.helpers'

const VERDICTS: Record<AiCheck['verdict'], { label: string; tone: string }> = {
  matches: { label: "Matches the maker's specs", tone: 'text-pine' },
  differs: { label: "Differs from the maker's specs", tone: 'text-amber' },
  filled: { label: "Found the maker's specs for what the catalog is missing", tone: 'text-pine' },
  unconfirmed: { label: "Couldn't confirm it on the maker's site — check it by hand", tone: 'text-text-mid' },
}
const META_CLS = 'font-mono text-label tracking-[0.08em] text-text-dim'

function ChangeRow({ group, ticked, onToggle }: { group: ChangeGroup; ticked: boolean; onToggle: () => void }) {
  return (
    <label className="flex items-start gap-2.5 py-1.5 border-t border-border first:border-0 cursor-pointer">
      <input type="checkbox" checked={ticked} onChange={onToggle} className="mt-1" />
      <span className="flex-1 min-w-0 flex flex-col gap-0.5 text-body-sm">
        {group.lines.map((l, i) => (
          <span key={i} className="break-words">
            <span className="text-text-mid">{l.field}</span>{' '}
            {!l.added && <><span className="text-text-dim line-through">{l.from}</span>{' → '}</>}
            <span>{l.to}</span>
          </span>
        ))}
      </span>
      <span className={`${META_CLS} uppercase shrink-0 ${group.fillsIn ? 'text-pine' : 'text-amber'}`}>{group.fillsIn ? 'Filled in' : 'Differs'}</span>
    </label>
  )
}

/** A saved check: its verdict, the changes to tick and apply, and the pages it read. */
function CheckResult({ product, check, onApplied }: { product: CatalogProduct; check: AiCheck; onApplied: (count: number) => void }) {
  const sys = useUnitSystem()
  const groups = changeGroups(product, check.changes, sys)
  const [unticked, setUnticked] = useState<ReadonlySet<ChangeKey>>(new Set())
  const apply = useEditCatalogProduct()
  const { error, run } = useSaveError()
  const ticked = new Set(groups.map((g) => g.key).filter((k) => !unticked.has(k)))
  const toggle = (key: ChangeKey) => setUnticked((prev) => {
    const next = new Set(prev)
    if (!next.delete(key)) next.add(key)
    return next
  })
  const applyTicked = async () => {
    if (await run(() => apply.mutateAsync({ id: product._id, changes: pickChanges(check.changes, ticked) }))) onApplied(ticked.size)
  }

  return (
    <div className="flex flex-col gap-2.5">
      <p className={`text-body-sm font-semibold ${VERDICTS[check.verdict].tone}`}>{VERDICTS[check.verdict].label}</p>
      <p className={META_CLS}>{check.confidence} confidence · checked {relativeTime(check.checkedAt)}</p>
      {groups.length > 0 && (
        <>
          <div>{groups.map((g) => <ChangeRow key={g.key} group={g} ticked={ticked.has(g.key)} onToggle={() => toggle(g.key)} />)}</div>
          <SaveErrorAlert error={error} />
          <button type="button" className="btn btn-primary btn-sm self-end" disabled={ticked.size === 0 || apply.isPending} onClick={applyTicked}>
            {apply.isPending ? 'Applying…' : `Apply ${ticked.size === 1 ? '1 change' : `${ticked.size} changes`}`}
          </button>
        </>
      )}
      {check.verdict === 'matches' && groups.length === 0 && <p className="text-fine text-text-mid">Nothing to change — verify it when you're happy.</p>}
      {check.sources.length > 0 && (
        <ul className="flex flex-col gap-0.5 text-fine">
          {check.sources.filter((s) => isSafeExternalUrl(s.url)).map((s) => (
            <li key={s.url} className="truncate"><a href={s.url} target="_blank" rel="noopener noreferrer" className="text-amber hover:text-amber-hover">{sourceLabel(s)} ↗</a></li>
          ))}
        </ul>
      )}
    </div>
  )
}

// Admins only: look the product up on its maker's site, then apply the corrections and fill-ins it finds.
export function AiCheckPanel({ product }: { product: CatalogProduct }) {
  const check = useCheckCatalogProduct()
  const { error, run } = useSaveError()
  // What the last Apply did — applying all of a check's changes clears it, so this says so. Reset by a new check.
  const [applied, setApplied] = useState<number | null>(null)
  const saved = product.aiCheck
  const runCheck = () => {
    setApplied(null)
    return run(() => check.mutateAsync(product._id).then(() => undefined), "The check didn't finish — try again.")
  }

  return (
    <section aria-label="AI check" className="flex flex-col gap-3 p-4 border border-border rounded-xl bg-surface-2/40">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-heading text-sub font-bold inline-flex items-center gap-2"><IconSparkle /> AI check</h3>
        <button type="button" className="btn btn-ghost btn-sm" disabled={check.isPending} onClick={runCheck}>
          {check.isPending ? 'Checking…' : saved ? 'Check again' : 'Check with AI'}
        </button>
      </div>
      <SaveErrorAlert error={error} />
      {applied !== null && !check.isPending && (
        <p className="text-fine text-pine">Applied {applied === 1 ? '1 change' : `${applied} changes`} from the maker's specs. Verify it when you're happy.</p>
      )}
      {check.isPending ? (
        <MoonLoader label="Reading the maker's site — this can take a minute." />
      ) : saved ? (
        <CheckResult key={saved.checkedAt} product={product} check={saved} onApplied={setApplied} />
      ) : applied === null && (
        <p className="text-fine text-text-mid">Looks it up on the maker's site, compares the specs, and fills in anything the catalog is missing. Nothing changes until you apply it.</p>
      )}
    </section>
  )
}
