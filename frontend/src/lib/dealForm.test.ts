import { expect, test } from 'vitest'
import { chooseStage, startingFields } from './dealForm'
import type { Deal } from './types'

const today = '2026-12-23'
const deal = (fields: Partial<Deal>) =>
  ({
    stage: 'New',
    probability: 33,
    close_date: '2027-02-01',
    expected_close_date: '2027-02-01',
    ...fields,
  }) as Deal

const pick = ({ stage, probability, close_date }: ReturnType<typeof startingFields>) => ({
  stage,
  probability,
  close_date,
})

test('a new deal starts with the usual figure, and today if added as won or lost', () => {
  expect(pick(startingFields(undefined, 'New', today))).toEqual({
    stage: 'New',
    probability: '10',
    close_date: '',
  })
  expect(pick(startingFields(undefined, 'Won', today))).toEqual({
    stage: 'Won',
    probability: '100',
    close_date: today,
  })
})

test("choosing a stage fills in its probability, and today's date for won and lost", () => {
  const open = startingFields(deal({}), 'New', today)
  expect(pick(chooseStage(open, 'Proposal', deal({}), today))).toEqual({
    stage: 'Proposal',
    probability: '50',
    close_date: '2027-02-01',
  })
  expect(pick(chooseStage(open, 'Lost', deal({}), today))).toEqual({
    stage: 'Lost',
    probability: '0',
    close_date: today,
  })
})

test('changing back brings back what the deal had', () => {
  const original = deal({})
  const won = chooseStage(startingFields(original, 'New', today), 'Won', original, today)
  expect(pick(chooseStage(won, 'New', original, today))).toEqual({
    stage: 'New',
    probability: '33',
    close_date: '2027-02-01',
  })
})

test('reopening a closed deal brings back its expected date', () => {
  const closed = deal({ stage: 'Won', probability: 100, close_date: '2026-11-05' })
  const reopened = chooseStage(startingFields(closed, 'Won', today), 'Proposal', closed, today)
  expect(pick(reopened)).toEqual({ stage: 'Proposal', probability: '50', close_date: '2027-02-01' })
  // Won to Lost is today again, and back to Won is as it was
  const lost = chooseStage(reopened, 'Lost', closed, today)
  expect(lost.close_date).toBe(today)
  expect(chooseStage(lost, 'Won', closed, today).close_date).toBe('2026-11-05')
})

test('a date typed for a new deal survives trying a closed stage', () => {
  const typed = { ...startingFields(undefined, 'New', today), close_date: '2027-03-09' }
  const won = chooseStage(typed, 'Won', undefined, today)
  expect(chooseStage(won, 'Qualified', undefined, today).close_date).toBe('2027-03-09')
})
