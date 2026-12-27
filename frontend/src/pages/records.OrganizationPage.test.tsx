import { screen, within } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, expect, test, vi } from 'vitest'
import { failure, fakeApi, renderAt } from '@/testing'
import { OrganizationPage } from './OrganizationPage'

afterEach(() => {
  vi.unstubAllGlobals()
  // Sonner keeps showing a message to the next test's toaster until it's dismissed
  toast.dismiss()
})

const northwind = {
  id: 1,
  name: 'Northwind',
  website: 'https://northwind.example.com',
  industry: 'Retail',
  notes: 'Prefers email',
  contact_count: 2,
  deal_count: 1,
  contacts: [
    {
      id: 3,
      name: 'Ada Park',
      status: 'Customer',
      job_title: 'Buyer',
      email: 'ada@example.com',
      organization_id: 1,
    },
    { id: 4, name: 'Ben Ode', status: 'Lead', job_title: null, email: null, organization_id: 1 },
  ],
  deals: [{ id: 9, name: 'Spring order', stage: 'Proposal', value: 48000, close_date: null }],
}

const bare = {
  ...northwind,
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  deal_count: 0,
  contacts: [],
  deals: [],
}

async function openPage(organization: object = northwind, replies: Record<string, unknown> = {}) {
  const sent = fakeApi({
    'GET /organizations/1': organization,
    'GET /organizations': [
      northwind,
      { ...northwind, id: 2, name: 'Fabrikam', industry: 'Energy' },
      { ...northwind, id: 5, name: 'Contoso', industry: null },
    ],
    'GET /contacts': northwind.contacts,
    ...replies,
  })
  const view = renderAt(<OrganizationPage />, {
    path: '/organizations/:id',
    at: '/organizations/1',
  })
  await screen.findByRole('heading', { level: 1, name: 'Northwind' })
  return { ...view, sent }
}

const region = (name: string) => within(screen.getByRole('region', { name }))
const detail = (label: string) =>
  region('Details').getByText(label, { selector: 'dt' }).nextElementSibling

test("shows the organization's details, with the website opening in a new tab", async () => {
  await openPage()

  const website = region('Details').getByRole('link', { name: 'https://northwind.example.com' })
  expect(website.getAttribute('href')).toBe('https://northwind.example.com')
  expect(website.getAttribute('target')).toBe('_blank')
  expect(detail('Industry')?.textContent).toBe('Retail')
  expect(detail('Notes')?.textContent).toBe('Prefers email')
})

test('says None for details that are left out', async () => {
  await openPage(bare)

  for (const label of ['Website', 'Industry', 'Notes']) {
    expect(detail(label)?.textContent).toBe('None')
  }
})

test('lists the contacts and deals, each linking to its record', async () => {
  await openPage()

  const contacts = region('Contacts')
  const [ada, ben] = contacts.getAllByRole('listitem')
  expect(contacts.getByRole('link', { name: 'Ada Park' }).getAttribute('href')).toBe('/contacts/3')
  expect(ada.textContent).toContain('Customer')
  expect(ada.textContent).toContain('Buyer, ada@example.com')
  expect(ben.textContent).toBe('Ben OdeLead')
  const deal = region('Deals').getByRole('link', { name: 'Spring order' })
  expect(deal.getAttribute('href')).toBe('/deals/9')
})

test('says so when there are no contacts or deals', async () => {
  await openPage(bare)

  expect(region('Contacts').getByText('No contacts yet')).toBeTruthy()
  expect(region('Deals').getByText('No deals yet')).toBeTruthy()
})

test('adds a contact with the organization filled in', async () => {
  const { user, sent } = await openPage(northwind, { 'POST /contacts': { id: 8 } })

  await user.click(screen.getByRole('button', { name: 'Add contact' }))
  const form = within(await screen.findByRole('dialog', { name: 'Add contact' }))
  expect(form.getByRole('option', { name: 'Northwind', selected: true })).toBeTruthy()
  await user.type(form.getByRole('textbox', { name: 'Name' }), 'Cy Lane')
  await user.click(form.getByRole('button', { name: 'Add contact' }))

  expect(await screen.findByText('Contact added')).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(sent.find((request) => request.method === 'POST')).toMatchObject({
    path: '/contacts',
    body: { name: 'Cy Lane', organization_id: 1 },
  })
})

test('adds a deal with the organization filled in', async () => {
  const { user, sent } = await openPage(northwind, { 'POST /deals': { id: 10 } })

  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  const form = within(await screen.findByRole('dialog', { name: 'Add deal' }))
  expect(form.getByRole('option', { name: 'Northwind', selected: true })).toBeTruthy()
  await user.type(form.getByRole('textbox', { name: 'Name' }), 'Autumn order')
  await user.type(form.getByRole('textbox', { name: 'Value in dollars' }), '$1,200')
  await user.click(form.getByRole('button', { name: 'Add deal' }))

  expect(await screen.findByText('Deal added')).toBeTruthy()
  expect(sent.find((request) => request.method === 'POST')).toMatchObject({
    path: '/deals',
    body: { name: 'Autumn order', organization_id: 1, value: 1200 },
  })
})

test('edits the organization, suggesting industries already used', async () => {
  let current = northwind
  const { user, sent } = await openPage(northwind, {
    'GET /organizations/1': () => current,
    'PATCH /organizations/1': (body: object) => (current = { ...current, ...body }),
  })

  await user.click(screen.getByRole('button', { name: 'Edit' }))
  const form = within(await screen.findByRole('dialog', { name: 'Edit organization' }))
  const industry = form.getByRole<HTMLInputElement>('combobox', { name: 'Industry' })
  const suggestions = [...(industry.list?.options ?? [])].map((option) => option.value)
  expect(suggestions).toEqual(['Energy', 'Retail'])

  const name = form.getByRole('textbox', { name: 'Name' })
  await user.clear(name)
  await user.type(name, 'Northwind Traders')
  await user.click(form.getByRole('button', { name: 'Save changes' }))

  expect(await screen.findByRole('heading', { name: 'Northwind Traders' })).toBeTruthy()
  expect(screen.getByText('Organization saved')).toBeTruthy()
  expect(sent.find((request) => request.method === 'PATCH')?.body).toMatchObject({
    name: 'Northwind Traders',
    industry: 'Retail',
  })
})

test('can still be edited when the list of industries has not loaded', async () => {
  const { user } = await openPage(northwind, { 'GET /organizations': failure(500) })

  await user.click(screen.getByRole('button', { name: 'Edit' }))

  const form = within(await screen.findByRole('dialog', { name: 'Edit organization' }))
  expect(form.getByRole<HTMLInputElement>('textbox', { name: 'Name' }).value).toBe('Northwind')
})

test('says what deleting will do, then deletes and goes back to the table', async () => {
  const { user, sent, router } = await openPage(northwind, {
    'DELETE /organizations/1': undefined,
  })

  await user.click(screen.getByRole('button', { name: 'Delete' }))
  const dialog = within(screen.getByRole('alertdialog', { name: 'Delete Northwind?' }))
  expect(dialog.getByText('2 contacts and 1 deal will be kept, with no organization.')).toBeTruthy()
  await user.click(dialog.getByRole('button', { name: 'Delete' }))

  expect(await screen.findByText('Organization deleted')).toBeTruthy()
  expect(router.state.location.pathname).toBe('/organizations')
  expect(sent.filter((request) => request.method === 'DELETE')).toMatchObject([
    { path: '/organizations/1' },
  ])
})

test('keeps the organization when deleting is cancelled', async () => {
  const { user, sent, router } = await openPage(bare)

  await user.click(screen.getByRole('button', { name: 'Delete' }))
  const dialog = within(screen.getByRole('alertdialog'))
  expect(dialog.getByText('Nothing else is linked to it.')).toBeTruthy()
  await user.click(dialog.getByRole('button', { name: 'Cancel' }))

  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(router.state.location.pathname).toBe('/organizations/1')
  expect(sent.every((request) => request.method === 'GET')).toBe(true)
})
