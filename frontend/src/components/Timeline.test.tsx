import { render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { FollowUpNote } from './Timeline'

afterEach(() => vi.useRealTimers())

const note = (date: string, done = false) => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 23, 23, 30))
  render(<FollowUpNote date={date} done={done} />)
  return document.body.textContent
}

test('an open follow-up from yesterday is overdue', () => {
  expect(note('2026-12-22')).toBe('OverdueFollow up Dec 22, 2026')
})

test('one due today or later is not', () => {
  expect(note('2026-12-23')).toBe('Follow up today, Dec 23, 2026')
  expect(screen.queryByText('Overdue')).toBeNull()
})

test('a done follow-up is never overdue', () => {
  expect(note('2026-12-01', true)).toBe('Followed up, was due Dec 1, 2026')
  expect(screen.queryByText('Overdue')).toBeNull()
})
