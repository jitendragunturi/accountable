import { QueryClient } from '@tanstack/react-query'
import { expect, test, vi } from 'vitest'
import { columnsOf, moveDeal, openTotals, totals } from './board'
import { createBoardSaver } from './boardSaver'
import type { Stage } from './stages'
import type { Deal } from './types'

const today = '2026-12-23'

const deal = (id: number, stage: Stage, position: number, value = 1000, probability = 10) =>
  ({
    id,
    stage,
    position,
    value,
    probability,
    close_date: '2027-01-10',
    expected_close_date: '2027-01-10',
  }) as Deal

// New holds 1, 2, 3 top to bottom; Qualified holds 4
const board = [
  deal(1, 'New', 0),
  deal(2, 'New', 1),
  deal(3, 'New', 2),
  deal(4, 'Qualified', 0, 3000, 25),
]

const ids = (deals: Deal[], stage: Stage) => columnsOf(deals)[stage].map((d) => d.id)

test('column and board totals', () => {
  expect(totals(columnsOf(board).New)).toEqual({ count: 3, value: 3000, expected: 300 })
  expect(openTotals([...board, deal(5, 'Won', 0, 99999, 100)])).toEqual({
    count: 4,
    value: 6000,
    expected: 1050,
  })
  expect(totals([])).toEqual({ count: 0, value: 0, expected: 0 })
})

test('expected revenue is rounded once, after adding up', () => {
  const halves = [deal(1, 'New', 0, 5, 10), deal(2, 'New', 1, 5, 10), deal(3, 'New', 2, 5, 10)]
  // 1.5, not three lots of 0.5 rounded up
  expect(totals(halves).expected).toBe(2)
})

test.each([
  [1, 'New', 2, [2, 3, 1], null],
  [3, 'New', 0, [3, 1, 2], 1],
  [1, 'New', 1, [2, 1, 3], 3],
] as const)('card %i dropped in %s at %i', (id, stage, index, order, beforeId) => {
  const result = moveDeal(board, id, stage, index, today)!
  expect(ids(result.deals, 'New')).toEqual(order)
  expect(result.beforeId).toBe(beforeId)
  expect(columnsOf(result.deals).New.map((d) => d.position)).toEqual([0, 1, 2])
})

test.each([
  [0, [2, 4], 4],
  [1, [4, 2], null],
])('a card dropped in another column at %i', (index, order, beforeId) => {
  const result = moveDeal(board, 2, 'Qualified', index, today)!
  expect(ids(result.deals, 'Qualified')).toEqual(order)
  expect(ids(result.deals, 'New')).toEqual([1, 3])
  expect(result.beforeId).toBe(beforeId)
  const moved = result.deals.find((d) => d.id === 2)!
  expect([moved.stage, moved.probability, moved.close_date]).toEqual([
    'Qualified',
    25,
    '2027-01-10',
  ])
})

test('winning takes today as the close date, and reopening brings the old one back', () => {
  const won = moveDeal(board, 1, 'Won', 0, today)!.deals.find((d) => d.id === 1)!
  expect([won.probability, won.close_date]).toEqual([100, today])
  const back = moveDeal([won], 1, 'Proposal', 0, today)!.deals[0]
  expect([back.probability, back.close_date]).toEqual([50, '2027-01-10'])
})

test('dropping a card where it was does nothing', () => {
  expect(moveDeal(board, 2, 'New', 1, today)).toBeNull()
})

const move = (after: Deal[]) => ({ dealId: 1, stage: 'New' as const, beforeId: null, after })

test('moves are saved one at a time, and shown before they are saved', async () => {
  const finish: (() => void)[] = []
  const sent: number[] = []
  const saver = createBoardSaver(
    new QueryClient(),
    ({ after }) => new Promise<void>((resolve) => (sent.push(after.length), finish.push(resolve))),
    vi.fn(),
  )
  saver.move(move([board[0]]))
  const second = saver.move(move([board[0], board[1]]))
  expect(saver.get()).toHaveLength(2)
  await vi.waitFor(() => expect(sent).toEqual([1]))
  finish[0]()
  await vi.waitFor(() => expect(sent).toEqual([1, 2]))
  finish[1]()
  await second
  expect(saver.get()).toBeNull()
})

test('a failed save puts the board back and drops the moves made on top of it', async () => {
  const client = new QueryClient()
  client.setQueryData(['deals'], board)
  const send = vi.fn().mockRejectedValue(new Error('no'))
  const failed = vi.fn()
  const saver = createBoardSaver(client, send, failed)
  saver.move(move([board[0]]))
  await saver.move(move([board[1]]))
  expect(send).toHaveBeenCalledTimes(1)
  expect(failed).toHaveBeenCalledTimes(1)
  expect(saver.get()).toBeNull()
  expect(client.getQueryData(['deals'])).toBe(board)
})
