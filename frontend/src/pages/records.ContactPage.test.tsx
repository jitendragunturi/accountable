import { screen, within } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, renderAt } from '@/testing'
import { ContactPage } from './ContactPage'

afterEach(() => {
  vi.unstubAllGlobals()
  // Sonner keeps showing a message to the next test's toaster until it's dismissed
  toast.dismiss()
})

const ada = {
  id: 3,
  name: 'Ada Park',
  email: 'ada@example.com',
  phone: '555 0100',
  job_title: 'Buyer',
  status: 'Qualified',
  organization_id: 1,
  organization_name: 'Northwind',
  deal_count: 2,
  activity_count: 4,
  open_follow_up_count: 1,
  deals: [{ id: 9, name: 'Spring order', stage: 'Proposal', value: 48000, close_date: null }],
}

const bare = {
  ...ada,
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  deal_count: 0,
  activity_count: 0,
  open_follow_up_count: 0,
  deals: [],
}

const call = {
  id: 7,
  kind: 'activity',
  type: 'Call',
  description: 'Talked about pricing',
  at: '2026-01-05T12:00:00Z',
  deal_id: 9,
  deal_name: 'Spring order',
  follow_up_date: null,
  done: false,
}

async function openPage(contact: object = ada, replies: Record<string, unknown> = {}) {
  const sent = fakeApi({
    'GET /contacts/3': contact,
    'GET /contacts/3/timeline': [call],
    'GET /organizations': [{ id: 1, name: 'Northwind' }],
    ...replies,
  })
  const view = renderAt(<ContactPage />, { path: '/contacts/:id', at: '/contacts/3' })
  await screen.findByRole('heading', { level: 1, name: 'Ada Park' })
  return { ...view, sent }
}

const region = (name: string) => within(screen.getByRole('region', { name }))
const detail = (label: string) =>
  region('Details').getByText(label, { selector: 'dt' }).nextElementSibling

test("shows the contact's details, with links to the organization and to email them", async () => {
  await openPage()

  expect(detail('Status')?.textContent).toBe('Qualified')
  expect(detail('Job title')?.textContent).toBe('Buyer')
  expect(detail('Phone')?.textContent).toBe('555 0100')
  const details = region('Details')
  const organization = details.getByRole('link', { name: 'Northwind' })
  expect(organization.getAttribute('href')).toBe('/organizations/1')
  const email = details.getByRole('link', { name: 'ada@example.com' })
  expect(email.getAttribute('href')).toBe('mailto:ada@example.com')
})

test('says None for details that are left out', async () => {
  await openPage(bare)

  for (const label of ['Organization', 'Job title', 'Email', 'Phone']) {
    expect(detail(label)?.textContent).toBe('None')
  }
  expect(region('Deals').getByText('No deals yet')).toBeTruthy()
})

test('shows their deals and their timeline', async () => {
  await openPage()

  const deal = region('Deals').getByRole('link', { name: 'Spring order' })
  expect(deal.getAttribute('href')).toBe('/deals/9')
  expect(await region('Timeline').findByText('Talked about pricing')).toBeTruthy()
})

test('edits the contact and shows the change', async () => {
  let current = ada
  const { user, sent } = await openPage(ada, {
    'GET /contacts/3': () => current,
    'PATCH /contacts/3': (body: object) => (current = { ...current, ...body }),
  })

  await user.click(screen.getByRole('button', { name: 'Edit' }))
  const form = within(await screen.findByRole('dialog', { name: 'Edit contact' }))
  const title = form.getByRole('textbox', { name: 'Job title' })
  await user.clear(title)
  await user.type(title, 'Head buyer')
  await user.click(form.getByRole('button', { name: 'Save changes' }))

  expect(await screen.findByText('Contact saved')).toBeTruthy()
  expect(await region('Details').findByText('Head buyer')).toBeTruthy()
  expect(sent.find((request) => request.method === 'PATCH')).toMatchObject({
    path: '/contacts/3',
    body: { name: 'Ada Park', job_title: 'Head buyer', organization_id: 1 },
  })
})

test('closes the edit form without saving', async () => {
  const { user, sent } = await openPage()

  await user.click(screen.getByRole('button', { name: 'Edit' }))
  const form = within(await screen.findByRole('dialog', { name: 'Edit contact' }))
  await user.click(form.getByRole('button', { name: 'Cancel' }))

  expect(screen.queryByRole('dialog')).toBeNull()
  expect(sent.every((request) => request.method === 'GET')).toBe(true)
})

test('says what deleting will do, then deletes and goes back to the table', async () => {
  const { user, sent, router } = await openPage(ada, { 'DELETE /contacts/3': undefined })

  await user.click(screen.getByRole('button', { name: 'Delete' }))
  const dialog = within(screen.getByRole('alertdialog', { name: 'Delete Ada Park?' }))
  expect(dialog.getByText('2 deals will be kept, with no main contact.')).toBeTruthy()
  expect(dialog.getByText('4 activities will be deleted, including 1 open follow-up.')).toBeTruthy()
  await user.click(dialog.getByRole('button', { name: 'Delete' }))

  expect(await screen.findByText('Contact deleted')).toBeTruthy()
  expect(router.state.location.pathname).toBe('/contacts')
  expect(sent.filter((request) => request.method === 'DELETE')).toMatchObject([
    { path: '/contacts/3' },
  ])
})

test('closes the delete dialog when cancelled', async () => {
  const { user, router } = await openPage(bare)

  await user.click(screen.getByRole('button', { name: 'Delete' }))
  await user.click(screen.getByRole('button', { name: 'Cancel' }))

  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(router.state.location.pathname).toBe('/contacts/3')
})
