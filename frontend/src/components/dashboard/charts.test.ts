import { expect, test } from 'vitest'
import { axisTicks, monthLabel } from './charts'

test('the revenue axis takes round steps', () => {
  expect(axisTicks(211_000)).toEqual([0, 100_000, 200_000, 300_000])
  expect(axisTicks(143_000)).toEqual([0, 50_000, 100_000, 150_000])
  expect(axisTicks(0)).toEqual([0, 500])
})

test('months are named', () => {
  expect(monthLabel('2026-01')).toBe('Jan')
  expect(monthLabel('2026-12', true)).toBe('Dec 2026')
})
