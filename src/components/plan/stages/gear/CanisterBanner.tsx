import type { GroupItem, Pack } from '../../../../lib/planGear'
import type { StageBodyProps } from '../../types'
import { IconAlertTriangle, IconCheck, ICON_LG } from '../../../icons'
import { JumpChip } from '../../JumpChip'
import { canisterNeeded, hasCanister, packedFoodStorage, type GearChecklistInput } from './gearChecklist.helpers'

interface Props {
  need: GearChecklistInput['bearCanNeed']
  pack: Pack | null
  groupItems: GroupItem[]
  onJump: StageBodyProps['onJump']
}

const NEED_LABEL = { required: 'Bear canister required.', recommended: 'Bear canister recommended.' } as const

function canisterDetail(ok: boolean, storage: ReturnType<typeof packedFoodStorage>): string {
  if (ok) return `${storage.find((i) => i.sidedness === 'hard')?.name ?? 'A canister'} is going (hard-sided).`
  const unmarked = storage.find((i) => i.sidedness === undefined)
  if (unmarked) return `${unmarked.name} isn't marked hard-sided, so it doesn't count. Only a hard-sided canister does.`
  if (storage.length > 0) return "Only soft-sided storage is packed. Check it's allowed where you camp."
  return 'Add one from your closet, or as group gear someone carries.'
}

/** Shown when Food says the trip needs a canister: whether one's going, from the pack or the group gear. */
export function CanisterBanner({ need, pack, groupItems, onJump }: Props) {
  if (!canisterNeeded(need)) return null
  const ok = hasCanister(pack, groupItems)
  const detail = canisterDetail(ok, packedFoodStorage(pack, groupItems))

  return (
    <div role="status" className={`flex gap-3 items-center px-3.5 py-3 rounded-md border flex-wrap ${ok ? 'border-pine-border bg-pine-dim' : 'border-amber-border bg-amber-dim'}`}>
      <span className={ok ? 'text-pine' : 'text-amber'}>{ok ? <IconCheck size={ICON_LG} /> : <IconAlertTriangle size={ICON_LG} />}</span>
      <span className="flex-[1_1_280px] text-body-sm">{NEED_LABEL[need]} <span className="text-text-mid">{detail}</span></span>
      <JumpChip to="food" onJump={onJump}>Food</JumpChip>
    </div>
  )
}
