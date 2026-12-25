import { CheckItem } from '../../CheckItem'
import type { StageId } from '../../types'
import type { LeftoverItem } from './leftoverItems.helpers'
import { FinishInStageRow } from './FinishInStageRow'

interface Props {
  item: LeftoverItem
  onTick: (stage: StageId, text: string, done: boolean) => void
  onJump: (id: string) => void
}

/** One earlier stage's item: a tick box if Depart can tick it, else a link to its stage; tagged with the stage either way. */
export function StillOpenRow({ item, onTick, onJump }: Props) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 min-w-0">
        {item.tickable
          ? <CheckItem text={item.text} done={item.done} onToggle={() => onTick(item.stage, item.text, !item.done)} />
          : <FinishInStageRow text={item.text} label={item.label} onOpen={() => onJump(item.stage)} />}
      </div>
      <span className="font-mono text-label text-text-dim shrink-0">{item.label}</span>
    </div>
  )
}
