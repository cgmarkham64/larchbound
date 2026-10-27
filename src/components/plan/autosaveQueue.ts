import type { MyFoodData, PlanData } from './types'

const AUTOSAVE_DEBOUNCE_MS = 800
const RETRY_FIRST_MS = 2_000
const RETRY_SECOND_MS = 5_000
const RETRY_THIRD_MS = 15_000
const RETRY_MAX_MS = 30_000
// Delay before each retry of a failed save; the last one repeats while the plan is open.
const RETRY_DELAYS_MS = [RETRY_FIRST_MS, RETRY_SECOND_MS, RETRY_THIRD_MS, RETRY_MAX_MS]

export type SaveState = 'saved' | 'saving' | 'unsaved'
export type PendingSave = { stages: Partial<PlanData>; food: MyFoodData | undefined }
type StageKey = keyof PlanData
type Timer = ReturnType<typeof setTimeout> | undefined

/** Sends one batch; [stages result, food result], each settled independently. */
export type SendBatch = (batch: PendingSave) => Promise<[PromiseSettledResult<unknown>, PromiseSettledResult<unknown>]>
type SendResults = Awaited<ReturnType<SendBatch>>

const emptyPending = (): PendingSave => ({ stages: {}, food: undefined })

export function stageKeys(stages: Partial<PlanData>): StageKey[] {
  return Object.keys(stages).filter((k): k is StageKey => k in stages)
}

function isPendingEmpty({ stages, food }: PendingSave) {
  return stageKeys(stages).length === 0 && !food
}

// `newer` wins key by key: anything queued after a batch was sent replaces what that batch carried.
function mergePending(older: PendingSave, newer: Partial<PendingSave>): PendingSave {
  return { stages: { ...older.stages, ...newer.stages }, food: newer.food ?? older.food }
}

function failedPart(sent: PendingSave, [stagesResult, foodResult]: SendResults) {
  const stagesFailed = stagesResult.status === 'rejected'
  const foodFailed = foodResult.status === 'rejected'
  return { failed: stagesFailed || foodFailed, retry: { stages: stagesFailed ? sent.stages : {}, food: foodFailed ? sent.food : undefined } }
}

interface QueueState {
  send: SendBatch
  onState: (state: SaveState) => void
  pending: PendingSave
  inFlight: boolean
  disposed: boolean
  attempt: number
  debounceTimer: Timer
  retryTimer: Timer
}

function report(q: QueueState) {
  q.onState(q.inFlight ? 'saving' : isPendingEmpty(q.pending) ? 'saved' : 'unsaved')
}

function scheduleRetry(q: QueueState) {
  // Once the plan is closed, retry through the schedule once rather than forever.
  if (q.disposed && q.attempt >= RETRY_DELAYS_MS.length) return
  q.retryTimer = setTimeout(() => flush(q), RETRY_DELAYS_MS[Math.min(q.attempt, RETRY_DELAYS_MS.length - 1)])
  q.attempt++
}

function settle(q: QueueState, sent: PendingSave, results: SendResults) {
  q.inFlight = false
  const { failed, retry } = failedPart(sent, results)
  q.pending = mergePending(retry, q.pending)
  if (failed) scheduleRetry(q)
  else q.attempt = 0
  // Edits that arrived mid-flight go now, unless the user is still typing (the debounce will send them).
  if (!failed && q.debounceTimer === undefined && !isPendingEmpty(q.pending)) flush(q)
  else report(q)
}

function flush(q: QueueState) {
  if (q.inFlight || isPendingEmpty(q.pending)) return
  clearTimeout(q.debounceTimer); q.debounceTimer = undefined
  clearTimeout(q.retryTimer); q.retryTimer = undefined
  const sent = q.pending
  q.pending = emptyPending()
  q.inFlight = true
  report(q)
  void q.send(sent).then((results) => settle(q, sent, results))
}

function enqueue(q: QueueState, next: Partial<PendingSave>) {
  q.pending = mergePending(q.pending, next)
  clearTimeout(q.debounceTimer)
  q.debounceTimer = setTimeout(() => { q.debounceTimer = undefined; flush(q) }, AUTOSAVE_DEBOUNCE_MS)
  report(q)
}

/**
 * The debounced save pipeline, kept free of React so its ordering rules are
 * easy to follow. At most one batch is in flight: edits made meanwhile wait in
 * `pending` and go out once it settles. So requests reach the server in the
 * order edits were made, and anything in `pending` is always newer than what's
 * in flight — a failed batch can go back underneath it without overwriting.
 * Failed batches retry on a backoff schedule.
 */
export function createSaveQueue(send: SendBatch, onState: (state: SaveState) => void) {
  const q: QueueState = {
    send, onState, pending: emptyPending(), inFlight: false, disposed: false, attempt: 0,
    debounceTimer: undefined, retryTimer: undefined,
  }
  return {
    queue: (next: Partial<PendingSave>) => enqueue(q, next),
    /** Sends anything waiting now (e.g. when the browser comes back online). */
    flush: () => flush(q),
    hasUnsaved: () => q.inFlight || !isPendingEmpty(q.pending),
    /** The plan closed: send what's waiting now; retries stop after one pass of the schedule. */
    dispose: () => { q.disposed = true; flush(q) },
  }
}
