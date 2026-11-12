import type { MemberTotals } from '../../../../lib/planGear'
import { useUnitSystem } from '../../../../hooks/useUnitSystem'
import { fmtTotalWeight } from '../../../../lib/units'
import { initials } from '../../../../lib/utils'
import { carriedGrams } from './gearStage.helpers'

const PERCENT = 100

// Order and colours of each bar's segments, matched by the legend.
const SEGMENTS = [
  { key: 'baseGrams', label: 'Personal base', cls: 'bg-amber' },
  { key: 'groupGrams', label: 'Group gear', cls: 'bg-sky' },
  { key: 'foodGrams', label: 'Food', cls: 'bg-pine' },
  { key: 'consumableGrams', label: 'Consumables', cls: 'bg-text-dim' },
  { key: 'waterGrams', label: 'Water', cls: 'bg-sky/50' },
] as const

function MemberBar({ member, maxGrams }: { member: MemberTotals; maxGrams: number }) {
  const sys = useUnitSystem()
  const total = carriedGrams(member)
  const label = `${member.name}: ${fmtTotalWeight(total, sys)}, ${fmtTotalWeight(member.groupGrams, sys)} of it group gear`
  return (
    <li className="flex items-center gap-3.5 flex-wrap">
      <span className="flex-[0_0_140px] flex items-center gap-2.5 min-w-0">
        <span aria-hidden="true" className="w-8 h-8 shrink-0 rounded-full bg-surface-3 text-text-mid font-semibold text-fine flex items-center justify-center">{initials(member.name)}</span>
        <span className="font-semibold truncate">{member.name}</span>
      </span>
      <span className="flex-[1_1_300px] min-w-0">
        {member.hasPack || total > 0
          ? (
            <span role="img" aria-label={label} className="flex h-3.5 gap-0.5 rounded-sm overflow-hidden" style={{ width: `${maxGrams ? (total / maxGrams) * PERCENT : 0}%` }}>
              {SEGMENTS.map(({ key, cls }) => <span key={key} className={cls} style={{ flex: `${member[key]} 1 0` }} />)}
            </span>
          )
          : <span className="text-fine text-text-dim">Hasn't packed yet</span>}
      </span>
      <span className="flex-[0_0_80px] text-right font-mono text-body-lg">{fmtTotalWeight(total, sys)}</span>
    </li>
  )
}

/** Each person's carried weight as a stacked bar. Totals only — nobody's list is shown. */
export function PartyWeights({ members }: { members: MemberTotals[] }) {
  const maxGrams = Math.max(0, ...members.map(carriedGrams))
  return (
    <section aria-labelledby="party-h" className="bg-surface border border-border rounded-lg px-5 py-[18px] flex flex-col gap-3.5">
      <div className="flex justify-between items-baseline gap-2.5 flex-wrap">
        <h2 id="party-h" className="font-heading text-sub font-bold">Pack weights</h2>
        <span className="text-fine text-text-dim">Partners see totals, not each other's lists</span>
      </div>
      <ul className="list-none m-0 p-0 flex flex-col gap-3.5">
        {members.map((m) => <MemberBar key={m.sub} member={m} maxGrams={maxGrams} />)}
      </ul>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-fine text-text-mid">
        {SEGMENTS.map(({ key, label, cls }) => (
          <span key={key} className="inline-flex items-center gap-1.5"><span aria-hidden="true" className={`w-2 h-2 rounded-xs ${cls}`} />{label}</span>
        ))}
      </div>
    </section>
  )
}
