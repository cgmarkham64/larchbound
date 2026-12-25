import { useCallback } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchMyContacts, saveMyContacts, type EmergencyContact } from '../lib/contacts'

// In the query cache only — never the persisted auth store, which lives in localStorage.
const MY_CONTACTS_KEY = ['myContacts']
const SAVE_SCOPE = { id: 'my-contacts-saves' }

export function useMyContacts() {
  return useQuery({ queryKey: MY_CONTACTS_KEY, queryFn: fetchMyContacts, staleTime: Infinity })
}

/** Saves the whole list; the cache shows it at once, saves run in order, and a failure reloads what's saved. */
export function useSaveMyContacts() {
  const qc = useQueryClient()
  const { mutate, isError } = useMutation({
    mutationFn: saveMyContacts,
    scope: SAVE_SCOPE,
    onError: () => qc.invalidateQueries({ queryKey: MY_CONTACTS_KEY }),
  })
  const save = useCallback((contacts: EmergencyContact[]) => {
    void qc.cancelQueries({ queryKey: MY_CONTACTS_KEY })
    qc.setQueryData(MY_CONTACTS_KEY, contacts)
    mutate(contacts)
  }, [qc, mutate])
  /** The list as of now — so quick edits build on each other, not on the last render. */
  const latest = useCallback(() => qc.getQueryData<EmergencyContact[]>(MY_CONTACTS_KEY) ?? [], [qc])
  return { save, latest, failed: isError }
}
