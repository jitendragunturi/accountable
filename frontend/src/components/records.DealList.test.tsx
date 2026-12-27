import { screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Deal } from '@/lib/types'
import { renderAt } from '@/testing'
import { DealList } from './DealList'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 5, 15, 12))
})

afterEach(() => vi.useRealTimers())

const deal = (changes: Partial<Deal>) =>
  ({
    id: 9,
    name: 'Spring order',
    stage: 'Proposal',
    value: 48000,
    close_date: '2026-07-20',
    ...changes,
  }) as Deal

function rowFor(changes: Partial<Deal> = {}) {
  renderAt(<DealList deals={[deal(changes)]} />)
  return screen.getByRole('listitem').textContent
}

test("shows each deal's value, stage and close date, with a link to it", () => {
  expect(rowFor()).toBe('Spring order$48,000ProposalJul 20, 2026')
  expect(screen.getByRole('link', { name: 'Spring order' }).getAttribute('href')).toBe('/deals/9')
})

test('marks a late deal', () => {
  expect(rowFor({ close_date: '2026-06-14' })).toBe('Spring order$48,000ProposalLateJun 14, 2026')
})

test('leaves out a close date that is not set', () => {
  expect(rowFor({ close_date: null })).toBe('Spring order$48,000Proposal')
})

test('says when there are no deals', () => {
  renderAt(<DealList deals={[]} />)

  expect(screen.getByText('No deals yet')).toBeTruthy()
  expect(screen.queryByRole('list')).toBeNull()
})
