import { expect, test } from 'vitest'
import { axisTicks, monthLabel, periodOf } from './charts'

test('the revenue axis takes round steps', () => {
  expect(axisTicks(211_000)).toEqual([0, 100_000, 200_000, 300_000])
  expect(axisTicks(143_000)).toEqual([0, 50_000, 100_000, 150_000])
  expect(axisTicks(0)).toEqual([0, 500])
})

test('the count axis takes whole numbers', () => {
  expect(axisTicks(4, 2, 2)).toEqual([0, 2, 4])
  expect(axisTicks(5, 2, 2)).toEqual([0, 3, 6])
  expect(axisTicks(0, 2, 2)).toEqual([0, 1])
})

test('a chart says which year or years its months cover', () => {
  expect(periodOf([{ month: '2026-01' }, { month: '2026-12' }])).toBe('2026')
  expect(periodOf([{ month: '2026-02' }, { month: '2027-01' }])).toBe('Feb 2026 to Jan 2027')
})

test('months are named', () => {
  expect(monthLabel('2026-01')).toBe('Jan')
  expect(monthLabel('2026-12', true)).toBe('Dec 2026')
})
