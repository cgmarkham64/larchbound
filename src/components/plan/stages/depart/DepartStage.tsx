import type { StageBodyProps } from '../../types'
import { useDepartStage } from './departStage.hooks'
import { BeforeYouLeaveCard } from './BeforeYouLeaveCard'
import { EmergencyContactsCard } from './EmergencyContactsCard'
import { TripNotesCard } from './TripNotesCard'
import { StillOpenCard } from './StillOpenCard'
import { PrintoutsCard } from './PrintoutsCard'
import { tickedBy } from './departChecklist.helpers'

export function DepartStage(props: StageBodyProps) {
  const { notes, setNotes, checklist, contacts } = useDepartStage(props)
  const { party, personal, leftovers, mySub } = checklist

  return (
    <div className="flex-1 overflow-y-auto p-8 pb-20">
      <div className="grid gap-7 max-w-[1100px] grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-[18px]">
          <BeforeYouLeaveCard
            party={party}
            personal={personal}
            canEditParty={!!props.onChange}
            tickedBy={item => tickedBy(item, props.trip, mySub)}
          />
          <EmergencyContactsCard contacts={contacts} />
          <TripNotesCard notes={notes} onChange={props.onChange ? setNotes : undefined} />
        </div>

        <aside className="flex flex-col gap-3.5">
          <StillOpenCard items={leftovers.items} onTick={leftovers.tick} onJump={props.onJump} />
          <PrintoutsCard />
        </aside>
      </div>
    </div>
  )
}
