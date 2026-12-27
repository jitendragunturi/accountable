import { screen, within } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { failure, fakeApi, renderAt } from '@/testing'
import { Timeline } from './Timeline'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 5, 15, 12))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  // Sonner keeps showing a message to the next test's toaster until it's dismissed
  toast.dismiss()
})

const at = (day: number, hour: number) => new Date(2026, 5, day, hour, 30).toISOString()

const call = {
  id: 7,
  kind: 'activity',
  type: 'Call',
  description: 'Talked about pricing',
  at: at(15, 9),
  deal_id: null,
  deal_name: null,
  follow_up_date: '2026-06-10',
  done: false,
}
const email = {
  ...call,
  id: 8,
  type: 'Email',
  description: 'Sent the quote',
  at: at(14, 16),
  deal_id: 9,
  deal_name: 'Spring order',
  follow_up_date: '2026-06-20',
  done: true,
}
const note = {
  ...call,
  id: 9,
  type: 'Note',
  description: 'Met at the fair',
  at: at(1, 10),
  follow_up_date: null,
}
const move = {
  id: 7,
  kind: 'stage_change',
  description: 'Moved from Proposal to Negotiation',
  at: at(1, 9),
  deal_id: 9,
  deal_name: 'Spring order',
}

const timeline = () => within(screen.getByRole('region', { name: 'Timeline' }))

async function openTimeline(
  entries: object[],
  replies: Record<string, unknown> = {},
  kind: 'contacts' | 'deals' = 'contacts',
) {
  const sent = fakeApi({ [`GET /${kind}/3/timeline`]: entries, ...replies })
  const view = renderAt(<Timeline kind={kind} id={3} />)
  if (entries.length) await timeline().findByRole('list')
  return { ...view, sent }
}

const entry = (description: string) =>
  within(screen.getByText(description).closest<HTMLElement>('li')!)

const logForm = () => within(screen.getByRole('form', { name: 'Log an activity' }))

test('lists entries in the order sent, each with its type and when it happened', async () => {
  await openTimeline([call, email, note, move])

  const items = timeline().getAllByRole('listitem')
  const expected = [
    ['Call', 'Talked about pricing', 'Today, 9:30 AM'],
    ['Email', 'Sent the quote', 'Yesterday, 4:30 PM'],
    ['Note', 'Met at the fair', 'Jun 1, 2026'],
    ['Stage change', 'Moved from Proposal to Negotiation', 'Jun 1, 2026'],
  ]
  expect(items).toHaveLength(expected.length)
  expected.forEach((texts, index) => {
    for (const text of texts) expect(within(items[index]).getByText(text)).toBeTruthy()
  })
})

test('does not offer to edit or delete a stage change', async () => {
  await openTimeline([move])

  expect(entry('Moved from Proposal to Negotiation').queryByRole('button')).toBeNull()
})

test("labels entries from a deal with a link to it on a contact's page", async () => {
  await openTimeline([call, email])

  const link = entry('Sent the quote').getByRole('link', { name: 'Spring order' })
  expect(link.getAttribute('href')).toBe('/deals/9')
  expect(entry('Talked about pricing').queryByRole('link')).toBeNull()
})

test("does not label entries with the deal on the deal's own page", async () => {
  await openTimeline([email], {}, 'deals')

  expect(screen.queryByRole('link')).toBeNull()
})

test('shows where each follow-up stands', async () => {
  await openTimeline([call, email, note])

  const open = entry('Talked about pricing')
  expect(open.getByText('Overdue')).toBeTruthy()
  expect(open.getByRole('button', { name: 'Mark done' })).toBeTruthy()
  const done = entry('Sent the quote')
  expect(done.queryByText('Overdue')).toBeNull()
  expect(done.getByRole('button', { name: 'Mark not done' })).toBeTruthy()
  expect(entry('Met at the fair').queryByRole('button', { name: /^Mark/ })).toBeNull()
})

test('says when a follow-up is due today', async () => {
  await openTimeline([{ ...call, follow_up_date: '2026-06-15' }])

  expect(entry('Talked about pricing').getByText(/^Follow up today/)).toBeTruthy()
  expect(screen.queryByText('Overdue')).toBeNull()
})

test.each([
  { done: false, press: 'Mark done', message: 'Marked done', then: 'Mark not done' },
  { done: true, press: 'Mark not done', message: 'Marked not done', then: 'Mark done' },
])('$press saves the follow-up and says so', async ({ done, press, message, then }) => {
  let current = { ...call, done }
  const { user, sent } = await openTimeline([current], {
    'GET /contacts/3/timeline': () => [current],
    'PATCH /activities/7': (body: object) => (current = { ...current, ...body }),
  })

  await user.click(screen.getByRole('button', { name: press }))

  expect(await screen.findByText(message)).toBeTruthy()
  expect(await screen.findByRole('button', { name: then })).toBeTruthy()
  expect(sent.find((request) => request.method === 'PATCH')).toEqual({
    method: 'PATCH',
    path: '/activities/7',
    body: { done: !done },
  })
})

test('says when a follow-up could not be saved', async () => {
  const { user } = await openTimeline([call], { 'PATCH /activities/7': failure(500) })

  await user.click(screen.getByRole('button', { name: 'Mark done' }))

  expect(await screen.findByText("Couldn't save. Try again")).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Mark done' })).toBeTruthy()
})

test('says what to do when nothing has been logged', async () => {
  await openTimeline([])

  expect(await screen.findByText('Nothing logged yet')).toBeTruthy()
  expect(screen.getByText('Log a call, email or note above.')).toBeTruthy()
})

test('shows that it is loading, with the form ready to use', async () => {
  fakeApi({ 'GET /contacts/3/timeline': () => new Promise(() => {}) })
  renderAt(<Timeline kind="contacts" id={3} />)

  expect(screen.getByRole('status').textContent).toBe('Loading')
  expect(logForm().getByRole('button', { name: 'Log activity' })).toBeTruthy()
})

test('offers to try again when the timeline cannot be loaded', async () => {
  let reply: unknown = failure(500)
  const { user } = await openTimeline([], { 'GET /contacts/3/timeline': () => reply })

  expect((await screen.findByRole('alert')).textContent).toBe("Couldn't load the timeline")
  reply = [note]
  await user.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await screen.findByText('Met at the fair')).toBeTruthy()
})

test.each([
  { kind: 'contacts' as const, linked: { contact_id: 3 } },
  { kind: 'deals' as const, linked: { deal_id: 3 } },
])('logs an activity against the record ($kind), then clears the form', async (given) => {
  let entries: object[] = []
  const { user, sent } = await openTimeline(
    [],
    {
      [`GET /${given.kind}/3/timeline`]: () => entries,
      'POST /activities': () => {
        entries = [{ ...note, description: 'Rang back' }]
        return { id: 9 }
      },
    },
    given.kind,
  )

  await user.selectOptions(logForm().getByRole('combobox', { name: 'Type' }), 'Call')
  await user.type(logForm().getByRole('textbox', { name: 'Description' }), 'Rang back')
  await user.click(logForm().getByRole('button', { name: 'Log activity' }))

  expect(await screen.findByText('Activity logged')).toBeTruthy()
  expect(await within(await timeline().findByRole('list')).findByText('Rang back')).toBeTruthy()
  const description = logForm().getByRole<HTMLTextAreaElement>('textbox', { name: 'Description' })
  expect(description.value).toBe('')
  expect(sent.find((request) => request.method === 'POST')?.body).toMatchObject({
    type: 'Call',
    description: 'Rang back',
    follow_up_date: null,
    ...given.linked,
  })
})

test('edits an activity in a panel', async () => {
  const { user, sent } = await openTimeline([call], { 'PATCH /activities/7': { id: 7 } })

  await user.click(screen.getByRole('button', { name: 'Edit activity: Talked about pricing' }))
  const panel = within(screen.getByRole('dialog', { name: 'Edit activity' }))
  const description = panel.getByRole('textbox', { name: 'Description' })
  await user.clear(description)
  await user.type(description, 'Agreed a price')
  await user.click(panel.getByRole('button', { name: 'Save changes' }))

  expect(await screen.findByText('Activity saved')).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(sent.find((request) => request.method === 'PATCH')).toMatchObject({
    path: '/activities/7',
    body: { type: 'Call', description: 'Agreed a price', follow_up_date: '2026-06-10' },
  })
})

test('closes the edit panel without saving', async () => {
  const { user, sent } = await openTimeline([call])

  await user.click(screen.getByRole('button', { name: 'Edit activity: Talked about pricing' }))
  const panel = within(screen.getByRole('dialog', { name: 'Edit activity' }))
  await user.click(panel.getByRole('button', { name: 'Cancel' }))

  expect(screen.queryByRole('dialog')).toBeNull()
  expect(sent.every((request) => request.method === 'GET')).toBe(true)
})

test('deletes only the activity, after asking', async () => {
  let entries: object[] = [call, note]
  const { user, sent } = await openTimeline(entries, {
    'GET /contacts/3/timeline': () => entries,
    'DELETE /activities/7': () => {
      entries = [note]
    },
  })

  await user.click(screen.getByRole('button', { name: 'Delete activity: Talked about pricing' }))
  const dialog = within(screen.getByRole('alertdialog', { name: 'Delete this call?' }))
  expect(dialog.getByText('This activity will be deleted.')).toBeTruthy()
  await user.click(dialog.getByRole('button', { name: 'Delete' }))

  expect(await screen.findByText('Activity deleted')).toBeTruthy()
  await vi.waitFor(() => expect(screen.queryByText('Talked about pricing')).toBeNull())
  expect(screen.getByText('Met at the fair')).toBeTruthy()
  expect(sent.filter((request) => request.method === 'DELETE')).toMatchObject([
    { path: '/activities/7' },
  ])
})

test('keeps the activity when deleting is cancelled', async () => {
  const { user, sent } = await openTimeline([note])

  await user.click(screen.getByRole('button', { name: 'Delete activity: Met at the fair' }))
  await user.click(screen.getByRole('button', { name: 'Cancel' }))

  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(screen.getByText('Met at the fair')).toBeTruthy()
  expect(sent.every((request) => request.method === 'GET')).toBe(true)
})
