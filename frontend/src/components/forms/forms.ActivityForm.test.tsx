import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { failure, fakeApi, renderAt } from '@/testing'
import type { ActivityEntry } from '@/lib/types'
import { ActivityForm } from './ActivityForm'

const call: ActivityEntry = {
  kind: 'activity',
  id: 9,
  type: 'Call',
  description: 'Talked about pricing',
  at: '2026-12-20T14:30:45Z',
  follow_up_date: '2027-01-04',
  done: false,
  deal_id: 7,
  deal_name: 'Renewal',
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 23, 10, 0))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  // Messages outlive the page that showed them
  toast.dismiss()
})

type Props = Omit<Parameters<typeof ActivityForm>[0], 'onDone'>

function open(props: Props, replies: Record<string, unknown> = {}) {
  const sent = fakeApi(replies)
  const onDone = vi.fn()
  const { user } = renderAt(<ActivityForm {...props} onDone={onDone} />)
  const save = () =>
    user.click(
      screen.getByRole('button', { name: props.activity ? 'Save changes' : 'Log activity' }),
    )
  return { sent, onDone, user, save }
}

const shown = (label: string) => screen.getByLabelText<HTMLInputElement>(label).value
const note = (label: string) => {
  const id = screen.getByLabelText(label).getAttribute('aria-describedby')
  return id ? document.getElementById(id)?.textContent : undefined
}
const enter = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

describe('logging', () => {
  test('starts as a note made now, at the top of the page', () => {
    open({ link: { contact_id: 3 } })
    const form = screen.getByRole('form', { name: 'Log an activity' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(shown('Type')).toBe('Note')
    expect(shown('When')).toBe('2026-12-23T10:00')
    expect(shown('Follow-up date')).toBe('')
    expect(within(form).queryByRole('checkbox', { name: 'Done' })).toBeNull()
  })

  test('saves a note for the contact, leaving the time to the server', async () => {
    const { sent, save, user, onDone } = open(
      { link: { contact_id: 3 } },
      { 'POST /activities': {} },
    )
    await user.type(screen.getByLabelText('Description'), '  Met at the show  ')
    await save()
    expect(await screen.findByText('Activity logged')).toBeTruthy()
    expect(sent).toEqual([
      {
        method: 'POST',
        path: '/activities',
        body: {
          type: 'Note',
          description: 'Met at the show',
          contact_id: 3,
          follow_up_date: null,
          done: false,
        },
      },
    ])
    expect(onDone).toHaveBeenCalled()
  })

  test('saves the chosen type, time and follow-up date for a deal', async () => {
    const { sent, save, user } = open({ link: { deal_id: 7 } }, { 'POST /activities': {} })
    await user.type(screen.getByLabelText('Description'), 'Sent the quote')
    await user.selectOptions(screen.getByLabelText('Type'), 'Email')
    enter('When', '2026-12-22T16:45')
    enter('Follow-up date', '2027-01-04')
    await save()
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0].body).toEqual({
      type: 'Email',
      description: 'Sent the quote',
      deal_id: 7,
      happened_at: new Date(2026, 11, 22, 16, 45).toISOString(),
      follow_up_date: '2027-01-04',
      done: false,
    })
  })

  test.each([
    ['', 'Enter a date and time'],
    ['2026-12-23T10:05', "Enter a time that isn't in the future"],
  ])('says how to fix the time "%s"', async (time, message) => {
    const { sent, save, onDone } = open({ link: { deal_id: 7 } })
    enter('When', time)
    await save()
    expect(note('When')).toBe(message)
    expect(note('Description')).toBe('Enter a description')
    expect(sent).toEqual([])
    expect(onDone).not.toHaveBeenCalled()
  })

  test('keeps what was typed when saving fails', async () => {
    const { save, user, onDone } = open(
      { link: { deal_id: 7 } },
      { 'POST /activities': failure(500) },
    )
    await user.type(screen.getByLabelText('Description'), 'Sent the quote')
    await save()
    expect(await screen.findByText("Couldn't save. Try again")).toBeTruthy()
    expect(shown('Description')).toBe('Sent the quote')
    expect(onDone).not.toHaveBeenCalled()
  })
})

describe('editing', () => {
  test('shows the activity in the side panel', () => {
    open({ activity: call })
    expect(screen.getByRole('dialog', { name: 'Edit activity' })).toBeTruthy()
    expect(shown('Type')).toBe('Call')
    expect(shown('Description')).toBe('Talked about pricing')
    const made = new Date(call.at)
    const pad = (part: number) => String(part).padStart(2, '0')
    expect(shown('When')).toBe(
      `${made.getFullYear()}-${pad(made.getMonth() + 1)}-${pad(made.getDate())}` +
        `T${pad(made.getHours())}:${pad(made.getMinutes())}`,
    )
    expect(shown('Follow-up date')).toBe('2027-01-04')
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Done' }).checked).toBe(false)
  })

  test('saves changes without moving the time, when it was left alone', async () => {
    const { sent, save, user, onDone } = open({ activity: call }, { 'PATCH /activities/9': {} })
    await user.click(screen.getByRole('checkbox', { name: 'Done' }))
    await save()
    expect(await screen.findByText('Activity saved')).toBeTruthy()
    expect(sent).toEqual([
      {
        method: 'PATCH',
        path: '/activities/9',
        body: {
          type: 'Call',
          description: 'Talked about pricing',
          follow_up_date: '2027-01-04',
          done: true,
        },
      },
    ])
    expect(onDone).toHaveBeenCalled()
  })

  test('saves a changed time', async () => {
    const { sent, save } = open({ activity: call }, { 'PATCH /activities/9': {} })
    enter('When', '2026-12-19T08:15')
    await save()
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({
      body: { happened_at: new Date(2026, 11, 19, 8, 15).toISOString() },
    })
  })

  test('offers Done only while there is a follow-up date', async () => {
    const { sent, save } = open({ activity: call }, { 'PATCH /activities/9': {} })
    enter('Follow-up date', '')
    expect(screen.queryByRole('checkbox', { name: 'Done' })).toBeNull()
    await save()
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({ body: { follow_up_date: null } })
  })

  test('cancelling an untouched activity finishes at once', async () => {
    const { user, onDone } = open({ activity: { ...call, follow_up_date: null } })
    expect(shown('Follow-up date')).toBe('')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onDone).toHaveBeenCalled()
  })
})
