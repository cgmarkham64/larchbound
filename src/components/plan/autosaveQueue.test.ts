// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSaveQueue, type PendingSave, type SaveState, type SendBatch } from './autosaveQueue'
import type { MyFoodData, PlanData } from './types'

type SendResults = Awaited<ReturnType<SendBatch>>

const OK: PromiseSettledResult<unknown> = { status: 'fulfilled', value: undefined }
const FAIL: PromiseSettledResult<unknown> = { status: 'rejected', reason: new Error('offline') }

const DEBOUNCE_MS = 800

function weather(notes: string): Partial<PlanData> {
  return {
    weather: {
      historicalReviewed: false, forecastChecked: false, gearAdjusted: false, departureRisk: null, notes,
    },
  }
}

const BEAR_CAN: Partial<PlanData> = { food: { bearCanNeed: 'required' } }

function myFood(calories: string): MyFoodData {
  return { meals: [], mealsLocked: false, resupplyStops: [], targets: { calories, protein: '', fat: '', carbs: '' } }
}

interface SentBatch {
  batch: PendingSave
  /** Resolves this batch's request and lets the queue react to it. */
  settle: (stages?: PromiseSettledResult<unknown>, food?: PromiseSettledResult<unknown>) => Promise<void>
}

function setup() {
  const sent: SentBatch[] = []
  const states: SaveState[] = []
  const send: SendBatch = (batch) => new Promise<SendResults>((resolve) => {
    sent.push({
      batch,
      settle: async (stages = OK, food = OK) => {
        resolve([stages, food])
        await vi.advanceTimersByTimeAsync(0)
      },
    })
  })
  const queue = createSaveQueue(send, (s) => states.push(s))
  return { queue, sent, states, last: () => sent[sent.length - 1] }
}

/** Fails the latest batch and returns how long until the queue retried it. */
async function failAndMeasureRetry(ctx: ReturnType<typeof setup>) {
  const before = ctx.sent.length
  await ctx.last().settle(FAIL, FAIL)
  let waited = 0
  while (ctx.sent.length === before) {
    await vi.advanceTimersByTimeAsync(1_000)
    waited += 1_000
    if (waited > 60_000) throw new Error('no retry within 60s')
  }
  return waited
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('createSaveQueue — debounce', () => {
  it('coalesces edits made within the debounce window into one batch', async () => {
    const { queue, sent } = setup()
    queue.queue({ stages: weather('a') })
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS - 300)
    queue.queue({ stages: BEAR_CAN })
    queue.queue({ stages: weather('b') })
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS - 1)
    expect(sent).toHaveLength(0)

    await vi.advanceTimersByTimeAsync(1)
    expect(sent).toHaveLength(1)
    expect(sent[0].batch).toEqual({ stages: { ...weather('b'), ...BEAR_CAN }, food: undefined })
  })

  it('carries the latest food alongside stage changes', async () => {
    const { queue, sent } = setup()
    queue.queue({ food: myFood('2000') })
    queue.queue({ stages: BEAR_CAN })
    queue.queue({ food: myFood('2500') })
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    expect(sent[0].batch).toEqual({ stages: BEAR_CAN, food: myFood('2500') })
  })

  it('flush() sends immediately and the debounce does not send it again', async () => {
    const { queue, sent } = setup()
    queue.queue({ stages: BEAR_CAN })
    queue.flush()
    expect(sent).toHaveLength(1)
    await sent[0].settle()
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS * 2)
    expect(sent).toHaveLength(1)
  })

  it('flush() with nothing pending sends nothing', () => {
    const { queue, sent } = setup()
    queue.flush()
    expect(sent).toHaveLength(0)
  })
})

describe('createSaveQueue — one batch in flight', () => {
  it('holds edits made mid-flight and sends them once the batch settles', async () => {
    const { queue, sent } = setup()
    queue.queue({ stages: weather('first') })
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    queue.queue({ stages: weather('second') })
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS * 5)
    expect(sent).toHaveLength(1)

    await sent[0].settle()
    expect(sent).toHaveLength(2)
    expect(sent[1].batch.stages).toEqual(weather('second'))
  })

  it('waits for the debounce if the user is still typing when the batch settles', async () => {
    const { queue, sent } = setup()
    queue.queue({ stages: weather('first') })
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    queue.queue({ stages: weather('second') })
    await sent[0].settle()
    expect(sent).toHaveLength(1)

    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    expect(sent).toHaveLength(2)
  })

  it('sends batches in the order the edits were made', async () => {
    const { queue, sent } = setup()
    for (const notes of ['one', 'two', 'three']) {
      queue.queue({ stages: weather(notes) })
      await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
      await sent[sent.length - 1].settle()
    }
    expect(sent.map((s) => s.batch.stages.weather?.notes)).toEqual(['one', 'two', 'three'])
  })
})

describe('createSaveQueue — failures', () => {
  it('retries only the part that failed', async () => {
    const { queue, sent } = setup()
    queue.queue({ stages: BEAR_CAN, food: myFood('2000') })
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    await sent[0].settle(OK, FAIL)

    await vi.advanceTimersByTimeAsync(2_000)
    expect(sent).toHaveLength(2)
    expect(sent[1].batch).toEqual({ stages: {}, food: myFood('2000') })
  })

  it('never lets a retried batch overwrite newer edits', async () => {
    const { queue, sent } = setup()
    queue.queue({ stages: { ...BEAR_CAN, ...weather('old') }, food: myFood('2000') })
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    queue.queue({ stages: weather('new'), food: myFood('3000') })
    await sent[0].settle(FAIL, FAIL)

    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    expect(sent).toHaveLength(2)
    // The failed batch's other stages still go, but the newer edits win key by key.
    expect(sent[1].batch).toEqual({ stages: { ...BEAR_CAN, ...weather('new') }, food: myFood('3000') })
  })

  it('cancels a scheduled retry once a newer batch goes out, so it cannot cut a later debounce short', async () => {
    const { queue, sent } = setup()
    queue.queue({ stages: BEAR_CAN })
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    await sent[0].settle(FAIL, FAIL) // retry due in 2s

    queue.queue({ stages: weather('newer') })
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    expect(sent).toHaveLength(2)
    await sent[1].settle()

    // Still typing past the moment the old retry was due: nothing goes until the debounce ends.
    await vi.advanceTimersByTimeAsync(1_000)
    queue.queue({ stages: weather('still typing') })
    await vi.advanceTimersByTimeAsync(300)
    expect(sent).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS - 300)
    expect(sent).toHaveLength(3)
  })

  it('backs off 2s → 5s → 15s → 30s, then repeats 30s', async () => {
    const ctx = setup()
    ctx.queue.queue({ stages: BEAR_CAN })
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)

    const delays = []
    for (let i = 0; i < 6; i++) delays.push(await failAndMeasureRetry(ctx))
    expect(delays).toEqual([2_000, 5_000, 15_000, 30_000, 30_000, 30_000])
  })

  it('restarts the backoff after a successful save', async () => {
    const ctx = setup()
    ctx.queue.queue({ stages: BEAR_CAN })
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    await failAndMeasureRetry(ctx)
    expect(await failAndMeasureRetry(ctx)).toBe(5_000)
    await ctx.last().settle()

    ctx.queue.queue({ stages: weather('later') })
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    expect(await failAndMeasureRetry(ctx)).toBe(2_000)
  })
})

describe('createSaveQueue — dispose', () => {
  it('sends pending edits immediately, without waiting for the debounce', () => {
    const { queue, sent } = setup()
    queue.queue({ stages: BEAR_CAN })
    queue.dispose()
    expect(sent).toHaveLength(1)
  })

  it('retries through the schedule once, then stops', async () => {
    const ctx = setup()
    ctx.queue.queue({ stages: BEAR_CAN })
    ctx.queue.dispose()
    for (let i = 0; i < 4; i++) await failAndMeasureRetry(ctx)
    expect(ctx.sent).toHaveLength(5)

    await ctx.last().settle(FAIL, FAIL)
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    expect(ctx.sent).toHaveLength(5)
    expect(ctx.queue.hasUnsaved()).toBe(true)
  })
})

describe('createSaveQueue — save state', () => {
  it('reports unsaved → saving → saved', async () => {
    const { queue, sent, states } = setup()
    queue.queue({ stages: BEAR_CAN })
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    await sent[0].settle()
    expect(states).toEqual(['unsaved', 'saving', 'saved'])
  })

  it('reports unsaved after a failure', async () => {
    const { queue, sent, states } = setup()
    queue.queue({ stages: BEAR_CAN })
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    await sent[0].settle(FAIL, OK)
    expect(states.at(-1)).toBe('unsaved')
  })

  it('hasUnsaved() covers both pending and in-flight edits', async () => {
    const { queue, sent } = setup()
    expect(queue.hasUnsaved()).toBe(false)
    queue.queue({ stages: BEAR_CAN })
    expect(queue.hasUnsaved()).toBe(true)
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
    expect(queue.hasUnsaved()).toBe(true)
    await sent[0].settle()
    expect(queue.hasUnsaved()).toBe(false)
  })
})
