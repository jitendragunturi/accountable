import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { failure, fakeApi, renderAt } from '../testing'
import { Contacts } from './Contacts'

const contact = (id: number, name: string, fields: Record<string, unknown> = {}) => ({
  id,
  name,
  status: 'Lead',
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  deal_count: 0,
  activity_count: 0,
  open_follow_up_count: 0,
  ...fields,
})

const contacts = [
  contact(1, 'Cy Young', {
    status: 'Customer',
    email: 'cy@example.com',
    phone: '555 0100',
    job_title: 'Buyer',
    organization_id: 3,
    organization_name: 'Acme',
    deal_count: 2,
    activity_count: 4,
    open_follow_up_count: 1,
  }),
  contact(2, 'ada byron', {
    status: 'Qualified',
    email: 'ada@example.com',
    phone: '555 0300',
    job_title: 'Director',
    organization_id: 4,
    organization_name: 'Zenith',
  }),
  contact(3, 'Bo Diddley'),
]

async function show(address = '/contacts', replies: Record<string, unknown> = {}) {
  const sent = fakeApi({
    'GET /contacts': contacts,
    'GET /organizations': [{ id: 3, name: 'Acme' }],
    ...replies,
  })
  const view = renderAt(<Contacts />, { path: '/contacts', at: address })
  await screen.findByRole('searchbox', { name: 'Search contacts' })
  return { ...view, sent }
}

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)
const cells = (name: string) =>
  within(screen.getByRole('link', { name }).closest('tr')!)
    .getAllByRole('cell')
    .map((cell) => cell.textContent)
const filter = (name: RegExp) =>
  within(screen.getByRole('group', { name: 'Status' })).getByRole('button', { name })

afterEach(() => vi.unstubAllGlobals())

describe('the table', () => {
  test('shows each contact with links to them and their organization', async () => {
    await show()
    expect(cells('Cy Young').slice(0, 6)).toEqual([
      'Cy Young',
      'Buyer',
      'Acme',
      'cy@example.com',
      '555 0100',
      'Customer',
    ])
    expect(cells('Bo Diddley').slice(0, 6)).toEqual(['Bo Diddley', '', '', '', '', 'Lead'])
    expect(screen.getByRole('link', { name: 'Cy Young' }).getAttribute('href')).toBe('/contacts/1')
    expect(screen.getByRole('link', { name: 'Acme' }).getAttribute('href')).toBe('/organizations/3')
  })

  test.each([
    ['Job title', ['Cy Young', 'ada byron', 'Bo Diddley']],
    ['Organization', ['Cy Young', 'ada byron', 'Bo Diddley']],
    ['Email', ['ada byron', 'Cy Young', 'Bo Diddley']],
    ['Phone', ['Cy Young', 'ada byron', 'Bo Diddley']],
    // Lead, Qualified, Customer, not alphabetical
    ['Status', ['Bo Diddley', 'ada byron', 'Cy Young']],
  ])('sorts from the %s heading, blanks last', async (heading, order) => {
    const { user } = await show()
    expect(names()).toEqual(['ada byron', 'Bo Diddley', 'Cy Young'])
    await user.click(screen.getByRole('button', { name: heading }))
    expect(names()).toEqual(order)
  })

  test.each([
    ['diddley', 'Bo Diddley'],
    ['buyer', 'Cy Young'],
    ['zenith', 'ada byron'],
    ['ada@', 'ada byron'],
    ['0100', 'Cy Young'],
    ['qualif', 'ada byron'],
  ])('search for "%s" looks through every column', async (text, found) => {
    const { user } = await show()
    await user.type(screen.getByRole('searchbox'), text)
    expect(names()).toEqual([found])
  })
})

describe('the status filter', () => {
  test('is kept from the address', async () => {
    await show('/contacts?status=Qualified')
    expect(names()).toEqual(['ada byron'])
    expect(filter(/^Qualified/).getAttribute('aria-pressed')).toBe('true')
    expect(filter(/^All/).getAttribute('aria-pressed')).toBe('false')
  })

  test('shows everyone for a status that does not exist', async () => {
    await show('/contacts?status=Stranger')
    expect(names()).toHaveLength(3)
    expect(filter(/^All/).getAttribute('aria-pressed')).toBe('true')
  })

  test('"All" takes the filter off and starts at the first page, keeping the search', async () => {
    const { user, router } = await show('/contacts?status=Lead&q=bo&page=2')
    await user.click(filter(/^All/))
    expect(router.state.location.search).toBe('?q=bo')
  })
})

describe('adding, editing and deleting', () => {
  test('a new contact is sent to the server', async () => {
    const { user, sent } = await show('/contacts', { 'POST /contacts': {} })
    await user.click(screen.getByRole('button', { name: 'Add contact' }))
    const panel = await screen.findByRole('dialog', { name: 'Add contact' })
    await user.type(within(panel).getByRole('textbox', { name: 'Name' }), 'Grace')
    await user.click(within(panel).getByRole('button', { name: 'Add contact' }))
    expect(await screen.findByText('Contact added')).toBeTruthy()
    const added = sent.find((request) => request.method === 'POST')
    expect(added?.body).toMatchObject({ name: 'Grace', status: 'Lead', organization_id: null })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  test("a row's Edit opens that contact's details", async () => {
    const { user } = await show()
    await user.click(screen.getByRole('button', { name: 'Edit Cy Young' }))
    const panel = await screen.findByRole('dialog', { name: 'Edit contact' })
    expect(within(panel).getByRole<HTMLInputElement>('textbox', { name: 'Email' }).value).toBe(
      'cy@example.com',
    )
    await user.click(within(panel).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('Delete says what will happen, then deletes', async () => {
    const { user, sent } = await show('/contacts', { 'DELETE /contacts/1': undefined })
    await user.click(screen.getByRole('button', { name: 'Delete Cy Young' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Cy Young?' })
    expect(dialog.textContent).toContain('2 deals will be kept, with no main contact.')
    expect(dialog.textContent).toContain(
      '4 activities will be deleted, including 1 open follow-up.',
    )
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Contact deleted')).toBeTruthy()
    expect(sent).toContainEqual({ method: 'DELETE', path: '/contacts/1', body: undefined })
  })

  test('cancelling a delete closes the question', async () => {
    const { user } = await show()
    await user.click(screen.getByRole('button', { name: 'Delete Bo Diddley' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
})

describe('before there is a table', () => {
  test('says there are no contacts yet', async () => {
    await show('/contacts', { 'GET /contacts': [] })
    expect(screen.getByText('No contacts yet')).toBeTruthy()
    expect(screen.getByText('Add your first one with the button above.')).toBeTruthy()
  })

  test('shows that it is loading', () => {
    fakeApi({ 'GET /contacts': () => new Promise(() => {}) })
    renderAt(<Contacts />)
    expect(screen.getByRole('status').textContent).toBe('Loading')
  })

  test('offers to try again when they cannot be loaded', async () => {
    let reply: unknown = failure(500)
    fakeApi({ 'GET /contacts': () => reply })
    const { user } = renderAt(<Contacts />)
    expect((await screen.findByRole('alert')).textContent).toBe("Couldn't load contacts")
    reply = contacts
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name: 'Bo Diddley' })).toBeTruthy()
  })
})
