import type { EmergencyContact } from '../../../../lib/contacts'
import type { MyDepart } from '../../../../lib/planDepart'
import { replaceContact, withId, withoutContact, withoutId } from '../../../contacts/contacts.helpers'
import { fromFormValues, type ContactValues } from '../../../contacts/contactForm.schema'
import type { SaveChoice } from '../../../contacts/ContactDialog'

export interface ContactStores {
  /** The caller's usual contacts, as of now. */
  usual: () => EmergencyContact[]
  saveUsual: (contacts: EmergencyContact[]) => void
  /** Their record for this trip, as of now. */
  trip: () => MyDepart
  saveTrip: (patch: Partial<MyDepart>) => void
}

const newId = () => crypto.randomUUID()

/** Every change a trip's contacts card can make. Each reads the latest lists, so quick clicks build on each other. */
export function tripContactActions({ usual, saveUsual, trip, saveTrip }: ContactStores) {
  const setTripContacts = (tripContacts: EmergencyContact[]) => saveTrip({ tripContacts })
  const setHidden = (hiddenContactIds: string[]) => saveTrip({ hiddenContactIds })
  return {
    add(values: ContactValues, choice: SaveChoice) {
      const contact = fromFormValues(values, newId())
      if (choice === 'every') saveUsual([...usual(), contact])
      else setTripContacts([...trip().tripContacts, contact])
    },
    /** "Just this trip" leaves the usual one off and keeps an edited copy here. */
    editUsual(id: string, values: ContactValues, choice: SaveChoice) {
      if (choice === 'every') { saveUsual(replaceContact(usual(), fromFormValues(values, id))); return }
      saveTrip({
        tripContacts: [...trip().tripContacts, fromFormValues(values, newId())],
        hiddenContactIds: withId(trip().hiddenContactIds, id),
      })
    },
    editTrip: (id: string, values: ContactValues) => setTripContacts(replaceContact(trip().tripContacts, fromFormValues(values, id))),
    removeTrip: (id: string) => setTripContacts(withoutContact(trip().tripContacts, id)),
    deleteUsual: (id: string) => saveUsual(withoutContact(usual(), id)),
    leaveOff: (id: string) => setHidden(withId(trip().hiddenContactIds, id)),
    addBack: (id: string) => setHidden(withoutId(trip().hiddenContactIds, id)),
    makeUsual(id: string) {
      const contact = trip().tripContacts.find(c => c.id === id)
      if (!contact) return
      saveUsual([...usual(), contact])
      setTripContacts(withoutContact(trip().tripContacts, id))
    },
  }
}

export type TripContactActions = ReturnType<typeof tripContactActions>
