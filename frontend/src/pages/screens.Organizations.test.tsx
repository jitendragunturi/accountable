import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { failure, fakeApi, renderAt } from '../testing'
import { Organizations } from './Organizations'

const organization = (id: number, name: string, fields: Record<string, unknown> = {}) => ({
  id,
  name,
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  deal_count: 0,
  open_deal_count: 0,
  open_value: 0,
  ...fields,
})

const organizations = [
  organization(1, 'Zenith', {
    website: 'https://zenith.example.com',
    industry: 'Retail',
    contact_count: 3,
    deal_count: 2,
    open_deal_count: 1,
    open_value: 48_000,
  }),
  organization(2, 'acme', {
    website: 'http://acme.example.com',
    industry: 'Education',
    contact_count: 1,
    open_deal_count: 4,
    open_value: 500,
  }),
  organization(3, 'Mill', { contact_count: 2 }),
  organization(4, 'Orchard', { industry: 'Software' }),
]

async function show(replies: Record<string, unknown> = {}) {
  const sent = fakeApi({ 'GET /organizations': organizations, ...replies })
  const view = renderAt(<Organizations />, { path: '/organizations' })
  await screen.findByRole('searchbox', { name: 'Search organizations' })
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

afterEach(() => vi.unstubAllGlobals())

describe('the table', () => {
  test('shows each organization with its counts and open value', async () => {
    await show()
    expect(cells('Zenith').slice(0, 6)).toEqual([
      'Zenith',
      'zenith.example.com',
      'Retail',
      '3',
      '1',
      '$48,000',
    ])
    expect(cells('Mill').slice(0, 6)).toEqual(['Mill', '', '', '2', '0', '$0'])
    expect(screen.getByRole('link', { name: 'Zenith' }).getAttribute('href')).toBe(
      '/organizations/1',
    )
  })

  test('opens a website in a new tab', async () => {
    await show()
    const website = screen.getByRole('link', { name: 'acme.example.com' })
    expect(website.getAttribute('href')).toBe('http://acme.example.com')
    expect(website.getAttribute('target')).toBe('_blank')
  })

  test('is first sorted by name, ignoring case', async () => {
    await show()
    expect(names()).toEqual(['acme', 'Mill', 'Orchard', 'Zenith'])
  })

  test.each([
    ['Website', ['acme', 'Zenith']],
    ['Industry', ['acme', 'Zenith', 'Orchard', 'Mill']],
    ['Contacts', ['Orchard', 'acme', 'Mill', 'Zenith']],
    ['Open deals', ['Mill', 'Orchard', 'Zenith', 'acme']],
    ['Open value', ['Mill', 'Orchard', 'acme', 'Zenith']],
  ])('sorts from the %s heading', async (heading, order) => {
    const { user } = await show()
    await user.click(screen.getByRole('button', { name: heading }))
    expect(names().slice(0, order.length)).toEqual(order)
  })

  test.each([
    ['ORCH', ['Orchard']],
    ['zenith.example', ['Zenith']],
    ['educ', ['acme']],
  ])('search for "%s" looks at name, website and industry', async (text, found) => {
    const { user } = await show()
    await user.type(screen.getByRole('searchbox'), text)
    expect(names()).toEqual(found)
  })
})

describe('adding, editing and deleting', () => {
  test('a new organization is sent to the server, with used industries suggested', async () => {
    const { user, sent } = await show({
      'GET /organizations': [...organizations, organization(5, 'Pier', { industry: 'Retail' })],
      'POST /organizations': {},
    })
    await user.click(screen.getByRole('button', { name: 'Add organization' }))
    const panel = await screen.findByRole('dialog', { name: 'Add organization' })
    const industry = within(panel).getByLabelText<HTMLInputElement>('Industry')
    expect([...industry.list!.options].map((option) => option.value)).toEqual([
      'Education',
      'Retail',
      'Software',
    ])
    await user.type(within(panel).getByRole('textbox', { name: 'Name' }), 'Harbor Co')
    await user.click(within(panel).getByRole('button', { name: 'Add organization' }))
    expect(await screen.findByText('Organization added')).toBeTruthy()
    const added = sent.find((request) => request.method === 'POST')
    expect(added?.path).toBe('/organizations')
    expect(added?.body).toMatchObject({ name: 'Harbor Co' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  test("a row's Edit opens that organization's details", async () => {
    const { user } = await show()
    await user.click(screen.getByRole('button', { name: 'Edit Zenith' }))
    const panel = await screen.findByRole('dialog', { name: 'Edit organization' })
    expect(within(panel).getByRole<HTMLInputElement>('textbox', { name: 'Name' }).value).toBe(
      'Zenith',
    )
    await user.click(within(panel).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('Delete says what is kept, then deletes', async () => {
    const { user, sent } = await show({ 'DELETE /organizations/1': undefined })
    await user.click(screen.getByRole('button', { name: 'Delete Zenith' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Zenith?' })
    expect(dialog.textContent).toContain(
      '3 contacts and 2 deals will be kept, with no organization.',
    )
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Organization deleted')).toBeTruthy()
    expect(sent).toContainEqual({ method: 'DELETE', path: '/organizations/1', body: undefined })
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  test('a delete that fails says so and leaves the question open', async () => {
    const { user } = await show({ 'DELETE /organizations/4': failure(500) })
    await user.click(screen.getByRole('button', { name: 'Delete Orchard' }))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog.textContent).toContain('Nothing else is linked to it.')
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText("Couldn't delete. Try again")).toBeTruthy()
    expect(screen.getByRole('alertdialog')).toBeTruthy()
  })

  test('cancelling a delete closes the question', async () => {
    const { user } = await show()
    await user.click(screen.getByRole('button', { name: 'Delete Mill' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
})

describe('before there is a table', () => {
  test('says there are none yet', async () => {
    await show({ 'GET /organizations': [] })
    expect(screen.getByText('No organizations yet')).toBeTruthy()
    expect(screen.getByText('Add your first one with the button above.')).toBeTruthy()
  })

  test('shows that it is loading', () => {
    fakeApi({ 'GET /organizations': () => new Promise(() => {}) })
    renderAt(<Organizations />)
    expect(screen.getByRole('status').textContent).toBe('Loading')
  })

  test('offers to try again when they cannot be loaded', async () => {
    let reply: unknown = failure(500)
    fakeApi({ 'GET /organizations': () => reply })
    const { user } = renderAt(<Organizations />)
    expect((await screen.findByRole('alert')).textContent).toBe("Couldn't load organizations")
    reply = organizations
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name: 'Mill' })).toBeTruthy()
  })
})
