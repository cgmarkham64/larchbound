import type { GroupItem, Pack } from '../../../../lib/planGear'
import type { StageBodyProps } from '../../types'
import { IconAlertTriangle, IconCheck, ICON_LG } from '../../../icons'
import { JumpChip } from '../../JumpChip'
import { canisterNeeded, hasCanister, isBearResistant, packedFoodStorage, type GearChecklistInput } from './gearChecklist.helpers'

interface Props {
  need: GearChecklistInput['bearCanNeed']
  pack: Pack | null
  groupItems: GroupItem[]
  onJump: StageBodyProps['onJump']
}

const NEED_LABEL = { required: 'Bear canister required.', recommended: 'Bear canister recommended.' } as const

// Food's need doesn't say which kind an area accepts, so a soft bag counts with a reminder.
const SOFT_ONLY_NOTE = "Some areas accept only hard-sided canisters (SEKI, for one). Check where you camp."

function canisterDetail(storage: ReturnType<typeof packedFoodStorage>): string {
  const hard = storage.find((i) => i.sidedness === 'hard')
  if (hard) return `${hard.name} is going (hard-sided).`
  const soft = storage.find((i) => i.sidedness === 'soft')
  if (soft) return `${soft.name} is going (soft-sided). ${SOFT_ONLY_NOTE}`
  const unmarked = storage.find((i) => !isBearResistant(i))
  if (unmarked) return `${unmarked.name} isn't marked hard- or soft-sided, so it doesn't count as bear-resistant storage.`
  return 'Add a canister or bear bag from your closet, or as group gear someone carries.'
}

/** Shown when Food says the trip needs a canister: whether one's going, from the pack or the group gear. */
export function CanisterBanner({ need, pack, groupItems, onJump }: Props) {
  if (!canisterNeeded(need)) return null
  const ok = hasCanister(pack, groupItems)
  const detail = canisterDetail(packedFoodStorage(pack, groupItems))

  return (
    <div role="status" className={`flex gap-3 items-center px-3.5 py-3 rounded-md border flex-wrap ${ok ? 'border-pine-border bg-pine-dim' : 'border-amber-border bg-amber-dim'}`}>
      <span className={ok ? 'text-pine' : 'text-amber'}>{ok ? <IconCheck size={ICON_LG} /> : <IconAlertTriangle size={ICON_LG} />}</span>
      <span className="flex-[1_1_280px] text-body-sm">{NEED_LABEL[need]} <span className="text-text-mid">{detail}</span></span>
      <JumpChip to="food" onJump={onJump}>Food</JumpChip>
    </div>
  )
}
