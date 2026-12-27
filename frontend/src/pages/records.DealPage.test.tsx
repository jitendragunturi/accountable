import { screen, waitFor, within } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fakeApi, renderAt } from '@/testing'
import { DealPage } from './DealPage'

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

const order = {
  id: 9,
  name: 'Spring order',
  organization_id: 1,
  organization_name: 'Northwind',
  contact_id: 3,
  contact_name: 'Ada Park',
  stage: 'Proposal',
  value: 48000,
  probability: 50,
  close_date: '2026-07-20',
  activity_count: 5,
  open_follow_up_count: 0,
  stage_change_count: 2,
}

async function openPage(deal: object = order, replies: Record<string, unknown> = {}) {
  const sent = fakeApi({
    'GET /deals/9': deal,
    'GET /deals/9/timeline': [],
    'GET /organizations': [{ id: 1, name: 'Northwind' }],
    'GET /contacts': [{ id: 3, name: 'Ada Park', organization_id: 1 }],
    ...replies,
  })
  const view = renderAt(<DealPage />, { path: '/deals/:id', at: '/deals/9' })
  await screen.findByRole('heading', { level: 1, name: 'Spring order' })
  return { ...view, sent }
}

const region = (name: string) => within(screen.getByRole('region', { name }))
const detail = (label: string) =>
  region('Details').getByText(label, { selector: 'dt' }).nextElementSibling

test("shows the deal's details, with links to its organization and main contact", async () => {
  await openPage()

  expect(detail('Value')?.textContent).toBe('$48,000')
  expect(detail('Probability')?.textContent).toBe('50%')
  expect(detail('Close date')?.textContent).toBe('Jul 20, 2026')
  const details = region('Details')
  const organization = details.getByRole('link', { name: 'Northwind' })
  expect(organization.getAttribute('href')).toBe('/organizations/1')
  const contact = details.getByRole('link', { name: 'Ada Park' })
  expect(contact.getAttribute('href')).toBe('/contacts/3')
})

test('says None for details that are left out', async () => {
  await openPage({
    ...order,
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    close_date: null,
  })

  for (const label of ['Close date', 'Organization', 'Main contact']) {
    expect(detail(label)?.textContent).toBe('None')
  }
})

test('marks an open deal past its close date as late', async () => {
  await openPage({ ...order, close_date: '2026-06-14' })

  expect(detail('Close date')?.textContent).toBe('Jun 14, 2026Late')
})

test('does not call a closed deal late', async () => {
  await openPage({ ...order, stage: 'Won', close_date: '2026-06-14' })

  expect(detail('Close date')?.textContent).toBe('Jun 14, 2026')
})

test("logs an activity on the deal's timeline", async () => {
  const { user, sent } = await openPage(order, { 'POST /activities': { id: 1 } })

  const timeline = region('Timeline')
  await user.type(timeline.getByRole('textbox', { name: 'Description' }), 'Sent the quote')
  await user.click(timeline.getByRole('button', { name: 'Log activity' }))

  expect(await screen.findByText('Activity logged')).toBeTruthy()
  expect(sent.find((request) => request.method === 'POST')).toMatchObject({
    path: '/activities',
    body: { deal_id: 9, description: 'Sent the quote' },
  })
})

test('opens the deal in a form to edit, and closes it again', async () => {
  const { user } = await openPage()

  await user.click(screen.getByRole('button', { name: 'Edit' }))
  const form = within(await screen.findByRole('dialog', { name: 'Edit deal' }))
  expect(form.getByRole<HTMLInputElement>('textbox', { name: 'Name' }).value).toBe('Spring order')
  await user.click(form.getByRole('button', { name: 'Cancel' }))

  expect(screen.queryByRole('dialog')).toBeNull()
})

test('says what deleting will do, then deletes and goes back to the table', async () => {
  const { user, sent, router } = await openPage(order, { 'DELETE /deals/9': undefined })

  await user.click(screen.getByRole('button', { name: 'Delete' }))
  const dialog = within(screen.getByRole('alertdialog', { name: 'Delete Spring order?' }))
  expect(
    dialog.getByText("5 activities and the deal's stage history will be deleted."),
  ).toBeTruthy()
  await user.click(dialog.getByRole('button', { name: 'Delete' }))

  expect(await screen.findByText('Deal deleted')).toBeTruthy()
  expect(router.state.location.pathname).toBe('/deals')
  expect(sent.filter((request) => request.method === 'DELETE')).toMatchObject([
    { path: '/deals/9' },
  ])
})

test('closes the delete dialog when cancelled', async () => {
  const { user, router } = await openPage()

  await user.click(screen.getByRole('button', { name: 'Delete' }))
  await user.click(screen.getByRole('button', { name: 'Cancel' }))

  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(router.state.location.pathname).toBe('/deals/9')
})

test('opens the stage menu by keyboard on the current stage, so Enter changes nothing', async () => {
  const { user, sent } = await openPage()

  screen.getByRole('button', { name: /^Stage/ }).focus()
  await user.keyboard('{Enter}')
  const current = await screen.findByRole('menuitemradio', { name: 'Proposal' })
  await waitFor(() => expect(document.activeElement).toBe(current))
  await user.keyboard('{Enter}')

  expect(screen.queryByRole('menu')).toBeNull()
  expect(sent.filter((request) => request.method === 'PATCH')).toEqual([])
})
