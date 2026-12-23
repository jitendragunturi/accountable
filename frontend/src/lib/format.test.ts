import { afterEach, expect, test, vi } from 'vitest'
import {
  followUpState,
  formatDate,
  formatMoment,
  isLate,
  localDate,
  localDateTime,
  money,
  shortMoney,
} from './format'

afterEach(() => vi.useRealTimers())

test('money is written with its currency', () => {
  expect(money(48000)).toBe('$48,000')
  expect(money(0)).toBe('$0')
  expect(money(1234567)).toBe('$1,234,567')
  expect(shortMoney(48000)).toBe('$48K')
})

test('dates are written as Jan 12, 2027', () => {
  expect(formatDate('2027-01-12')).toBe('Jan 12, 2027')
  expect(formatDate('2026-12-31')).toBe('Dec 31, 2026')
})

test('today is the local date, late at night and at the end of a month', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 10, 30, 23, 59))
  expect(localDate()).toBe('2026-11-30')
  vi.setSystemTime(new Date(2026, 11, 1, 0, 1))
  expect(localDate()).toBe('2026-12-01')
})

test('a deal is late when it is open and its close date is before today', () => {
  const today = '2026-12-23'
  expect(isLate({ stage: 'Proposal', close_date: '2026-12-22' }, today)).toBe(true)
  expect(isLate({ stage: 'Proposal', close_date: '2026-12-23' }, today)).toBe(false)
  expect(isLate({ stage: 'New', close_date: null }, today)).toBe(false)
  expect(isLate({ stage: 'Won', close_date: '2026-12-01' }, today)).toBe(false)
  expect(isLate({ stage: 'Lost', close_date: '2026-12-01' }, today)).toBe(false)
})

test('a follow-up is overdue the day after it was due', () => {
  expect(followUpState('2026-12-22', '2026-12-23')).toBe('overdue')
  expect(followUpState('2026-12-23', '2026-12-23')).toBe('today')
  expect(followUpState('2026-12-24', '2026-12-23')).toBe('upcoming')
  expect(followUpState('2026-11-30', '2026-12-01')).toBe('overdue')
})

test('recent times say today or yesterday', () => {
  const now = new Date(2027, 0, 1, 0, 30)
  const at = (moment: Date) => formatMoment(moment.toISOString(), now).replace(/\s/g, ' ')
  expect(at(new Date(2027, 0, 1, 0, 5))).toBe('Today, 12:05 AM')
  expect(at(new Date(2026, 11, 31, 23, 55))).toBe('Yesterday, 11:55 PM')
  expect(at(new Date(2026, 11, 30, 9, 0))).toBe('Dec 30, 2026')
  expect(localDateTime(new Date(2027, 0, 5, 9, 7))).toBe('2027-01-05T09:07')
})
