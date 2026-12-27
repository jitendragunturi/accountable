import { screen, waitFor } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { formatDate, localDate } from '@/lib/format'
import type { FollowUp } from '@/lib/types'
import { failure, fakeApi, renderAt } from '../../testing'
import { FollowUps } from './FollowUps'

const followUp = (id: number, description: string, changes: Partial<FollowUp> = {}): FollowUp => ({
  id,
  description,
  follow_up_date: '2999-05-06',
  deal_id: null,
  deal_name: null,
  contact_id: 7,
  contact_name: 'Ada Byron',
  ...changes,
})

/** The row for a follow-up, as text */
const row = (description: string) =>
  screen.getByRole('link', { name: description }).closest('li')!.textContent

// Sonner holds on to the pointer when a message is pressed, which jsdom can't do
Element.prototype.setPointerCapture = () => {}

afterEach(() => {
  toast.dismiss()
  vi.unstubAllGlobals()
})

describe('the list', () => {
  test('says which are overdue or due today', () => {
    fakeApi({})
    renderAt(
      <FollowUps
        items={[
          followUp(1, 'Chase the invoice', { follow_up_date: '2000-01-02' }),
          followUp(2, 'Ring back', { follow_up_date: localDate() }),
          followUp(3, 'Send samples'),
        ]}
      />,
    )
    expect(row('Chase the invoice')).toContain('OverdueJan 2, 2000')
    expect(row('Ring back')).toContain(`Today${formatDate(localDate())}`)
    expect(row('Ring back')).not.toContain('Overdue')
    expect(row('Send samples')).toContain('May 6, 2999')
    expect(row('Send samples')).not.toMatch(/Overdue|Today/)
  })

  test('names who and what each is about, and opens the deal or else the contact', async () => {
    fakeApi({})
    const { user, router } = renderAt(
      <FollowUps
        items={[
          followUp(1, 'Agree the price', { deal_id: 4, deal_name: 'Roof repair' }),
          followUp(2, 'Say hello'),
        ]}
      />,
    )
    expect(row('Agree the price')).toContain('Ada Byron, Roof repair')
    expect(screen.getByRole('link', { name: 'Say hello' }).getAttribute('href')).toBe('/contacts/7')
    await user.click(screen.getByRole('link', { name: 'Agree the price' }))
    expect(router.state.location.pathname).toBe('/deals/4')
  })

  test('says what to do when there are none', () => {
    fakeApi({})
    renderAt(<FollowUps items={[]} />)
    expect(screen.getByText('No follow-ups. Add a date when you log an activity.')).toBeTruthy()
  })
})

describe('marking done', () => {
  const items = [followUp(5, 'Ring back')]
  const mark = () => screen.getByRole('button', { name: 'Mark done: Ring back' })

  test('saves it, says so and can be undone', async () => {
    const sent = fakeApi({ 'PATCH /activities/5': {} })
    const { user } = renderAt(<FollowUps items={items} />)
    await user.click(mark())
    expect(await screen.findByText('Marked done: Ring back')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() =>
      expect(sent).toEqual([
        { method: 'PATCH', path: '/activities/5', body: { done: true } },
        { method: 'PATCH', path: '/activities/5', body: { done: false } },
      ]),
    )
  })

  test('says when it could not be saved', async () => {
    fakeApi({ 'PATCH /activities/5': failure(500) })
    const { user } = renderAt(<FollowUps items={items} />)
    await user.click(mark())
    expect(await screen.findByText("Couldn't save. Try again")).toBeTruthy()
    expect(screen.queryByText('Marked done: Ring back')).toBeNull()
  })
})
