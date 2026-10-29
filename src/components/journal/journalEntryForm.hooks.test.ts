import { describe, expect, it, vi } from 'vitest'
import { act, waitFor } from '@testing-library/react'
import { renderHookWithProviders } from '../../test/renderWithProviders'
import { makeJournalDay, makeTrip } from '../../test/factories'
import * as journalDaysApi from '../../lib/journalDays'
import type { FormValues } from './journalEntryForm.types'
import { useJournalEntrySave } from './journalEntryForm.hooks'

vi.mock('../../lib/journalDays')

const DAY_ONE = '2026-08-10'
const FORM: FormValues = { body: 'Goats on the ridge', wakeActual: '', onTrailActual: '', campActual: '' }

function renderSave() {
  const trip = makeTrip()
  return renderHookWithProviders(() => {
    const { submit, save } = useJournalEntrySave(trip, DAY_ONE, 1, undefined)
    return { submit, isError: save.isError }
  })
}

describe('useJournalEntrySave', () => {
  // Regression: Save entry disables itself mid-save, blurring the form into a second,
  // autosave submit — two POSTs of one new entry, the second a 409.
  it('ignores a submit while a save is already in flight', async () => {
    vi.mocked(journalDaysApi.createJournalDay).mockResolvedValue(makeJournalDay())
    const { result } = renderSave()

    await act(async () => {
      await Promise.all([
        result.current.submit(FORM, 'imperial', [], []),
        result.current.submit(FORM, 'imperial', [], []),
      ])
    })

    expect(journalDaysApi.createJournalDay).toHaveBeenCalledTimes(1)
  })

  it('reports a failed save as an error instead of rejecting', async () => {
    vi.mocked(journalDaysApi.createJournalDay).mockRejectedValue(new Error('409'))
    const { result } = renderSave()

    await act(() => result.current.submit(FORM, 'imperial', [], []))

    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})
