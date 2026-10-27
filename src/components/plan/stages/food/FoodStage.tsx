import type { StageBodyProps } from '../../types'
import { FoodStageContent } from './FoodStageContent'

// `myFood` is null when the person hasn't saved any food yet, and undefined
// only when it failed to load — starting blank then would overwrite their
// saved meals on the first edit.
export function FoodStage(props: StageBodyProps) {
  if (props.plan !== undefined && props.myFood === undefined) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-body-sm text-text-dim">
        Couldn't load your food plan. Refresh to try again.
      </div>
    )
  }
  return <FoodStageContent {...props} />
}
