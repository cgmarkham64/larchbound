import type { Trip } from '../../../../types'
import { useGearParty } from '../../../../hooks/useMyGear'
import { useAuthStore } from '../../../../store/auth'
import { MoonLoader } from '../../../ui/MoonLoader'
import { GroupGearList } from './GroupGearList'
import { ImbalanceNote } from './ImbalanceNote'
import { PartyWeights } from './PartyWeights'
import { groupGramsFor } from './gearStage.helpers'
import type { GearStageState } from './useGearStage'

export interface Carrier {
  sub: string
  /** "You" for the signed-in person. */
  name: string
}

/** Everyone on the trip, owner first, as the carrier choices. */
function carriersOf(trip: Trip, me: string | undefined): Carrier[] {
  const people = [
    ...(trip.ownerSub ? [{ sub: trip.ownerSub, name: trip.ownerName ?? 'Owner' }] : []),
    ...(trip.sharedWith ?? []).map(({ sub, name }) => ({ sub, name })),
  ]
  return people.map((p) => (p.sub === me ? { ...p, name: 'You' } : p))
}

interface Props {
  tripId: string
  trip: Trip
  state: GearStageState
  /** Group gear is shared, so only editors change it. */
  canEdit: boolean
}

export function PartyView({ tripId, trip, state, canEdit }: Props) {
  const me = useAuthStore((s) => s.user?.id)
  const { data, isPending, isError } = useGearParty(tripId, true)
  const carriers = carriersOf(trip, me)
  // Group gear is counted from the list on screen, so a carrier change shows before it's saved.
  const members = (data ?? []).map((m) => ({ ...m, name: m.sub === me ? 'You' : m.name, groupGrams: groupGramsFor(state.groupItems, m.sub) }))

  return (
    <div className="flex flex-col gap-[18px] max-w-[1000px]">
      {isPending && <div className="flex justify-center py-6"><MoonLoader /></div>}
      {isError && <p className="text-body-sm text-text-dim">Couldn't load the party's pack weights. Refresh to try again.</p>}
      {data && <PartyWeights members={members} />}
      {data && <ImbalanceNote members={members} />}
      <GroupGearList items={state.groupItems} carriers={carriers} me={me} onChange={canEdit ? state.setGroupItems : undefined} />
    </div>
  )
}
