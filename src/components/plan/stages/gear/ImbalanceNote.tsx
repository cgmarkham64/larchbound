import type { MemberTotals } from '../../../../lib/planGear'
import { useUnitSystem } from '../../../../hooks/useUnitSystem'
import { fmtTotalWeight } from '../../../../lib/units'
import { IconInfo } from '../../../icons'
import { packImbalance, YOU } from './gearStage.helpers'

/** Points out a lopsided split; who moves what is the group's call. */
export function ImbalanceNote({ members }: { members: MemberTotals[] }) {
  const sys = useUnitSystem()
  const imbalance = packImbalance(members)
  if (!imbalance) return null
  const { heavier, lighter, diffGrams } = imbalance
  const lighterName = lighter.name === YOU ? 'Your pack is' : `${lighter.name}'s pack is`
  const heavierName = heavier.name === YOU ? 'yours' : `${heavier.name}'s`

  return (
    <div role="status" className="flex gap-3 items-center px-3.5 py-3 rounded-md border border-sky-border bg-sky-dim text-body-sm">
      <span className="text-sky"><IconInfo /></span>
      <span>
        {lighterName} {fmtTotalWeight(diffGrams, sys)} lighter than {heavierName}.{' '}
        <span className="text-text-mid">Handing over some group gear below would even it out.</span>
      </span>
    </div>
  )
}
