import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { failure, fakeApi, renderAt } from '../testing'
import { Deals } from './Deals'

const deal = (id: number, name: string, fields: Record<string, unknown> = {}) => ({
  id,
  name,
  organization_id: null,
  organization_name: null,
  contact_id: null,
  contact_name: null,
  stage: 'New',
  value: 1000,
  probability: 10,
  close_date: null,
  expected_close_date: null,
  position: 0,
  activity_count: 0,
  open_follow_up_count: 0,
  stage_change_count: 0,
  ...fields,
})

const deals = [
  deal(1, 'Windows', {
    organization_id: 3,
    organization_name: 'Acme',
    contact_id: 8,
    contact_name: 'Ada Byron',
    stage: 'Won',
    value: 48_000,
    probability: 100,
    close_date: '2000-02-03',
    activity_count: 2,
    open_follow_up_count: 1,
    stage_change_count: 1,
  }),
  deal(2, 'Boiler', {
    organization_id: 4,
    organization_name: 'Zenith',
    stage: 'Proposal',
    value: 900,
    probability: 50,
    close_date: '2000-01-02',
  }),
  deal(3, 'Solar', { value: 12_000 }),
  deal(4, 'Attic', { close_date: '2000-02-03', stage: 'Lost', probability: 0, value: 50 }),
]

async function show(address = '/deals', replies: Record<string, unknown> = {}) {
  const sent = fakeApi({
    'GET /deals': deals,
    'GET /organizations': [{ id: 3, name: 'Acme' }],
    'GET /contacts': [],
    ...replies,
  })
  const view = renderAt(<Deals />, { path: '/deals', at: address })
  await screen.findByRole('searchbox', { name: 'Search deals' })
  return { ...view, sent }
}

const bodyRows = () => screen.getAllByRole('row').slice(1)
const names = () => bodyRows().map((row) => within(row).getAllByRole('cell')[0].textContent)
const cells = (name: string) =>
  within(screen.getByRole('link', { name }).closest('tr')!)
    .getAllByRole('cell')
    .map((cell) => cell.textContent)

afterEach(() => vi.unstubAllGlobals())

describe('the table', () => {
  test('shows each deal with its links, money and dates', async () => {
    await show()
    expect(cells('Windows').slice(0, 7)).toEqual([
      'Windows',
      'Acme',
      'Ada Byron',
      'Won',
      '$48,000',
      '100%',
      'Feb 3, 2000',
    ])
    expect(cells('Solar').slice(0, 7)).toEqual(['Solar', '', '', 'New', '$12,000', '10%', ''])
    const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href')
    expect(href('Windows')).toBe('/deals/1')
    expect(href('Acme')).toBe('/organizations/3')
    expect(href('Ada Byron')).toBe('/contacts/8')
  })

  test('marks an open deal past its close date as late', async () => {
    await show()
    expect(cells('Boiler')[6]).toBe('Jan 2, 2000Late')
    expect(cells('Windows')[6]).not.toContain('Late')
  })

  test('is first sorted by close date, ties by name and blanks last', async () => {
    await show()
    expect(names()).toEqual(['Boiler', 'Attic', 'Windows', 'Solar'])
  })

  test.each([
    ['Name', ['Attic', 'Boiler', 'Solar', 'Windows']],
    ['Organization', ['Windows', 'Boiler', 'Attic', 'Solar']],
    ['Main contact', ['Windows', 'Attic', 'Boiler', 'Solar']],
    // Pipeline order, not alphabetical
    ['Stage', ['Solar', 'Boiler', 'Windows', 'Attic']],
    ['Value', ['Attic', 'Boiler', 'Solar', 'Windows']],
    ['Probability', ['Attic', 'Solar', 'Boiler', 'Windows']],
  ])('sorts from the %s heading', async (heading, order) => {
    const { user } = await show()
    await user.click(screen.getByRole('button', { name: heading }))
    expect(names()).toEqual(order)
  })

  test.each([
    ['zeni', ['Boiler']],
    ['byron', ['Windows']],
    ['lost', ['Attic']],
    ['sol', ['Solar']],
  ])('search for "%s" looks at name, organization, contact and stage', async (text, found) => {
    const { user } = await show()
    await user.type(screen.getByRole('searchbox'), text)
    expect(names()).toEqual(found)
  })

  test('opens searched and sorted as the address says', async () => {
    await show('/deals?q=Won&sort=close_date&dir=desc')
    expect(screen.getByRole<HTMLInputElement>('searchbox').value).toBe('Won')
    expect(names()).toEqual(['Windows'])
  })
})

describe('adding, editing and deleting', () => {
  test('"Add deal" opens an empty form that can be closed', async () => {
    const { user } = await show()
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    const panel = await screen.findByRole('dialog', { name: 'Add deal' })
    expect(within(panel).getByRole<HTMLInputElement>('textbox', { name: 'Name' }).value).toBe('')
    await user.click(within(panel).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test("a row's Edit saves what was changed", async () => {
    const { user, sent } = await show('/deals', { 'PATCH /deals/1': {} })
    await user.click(screen.getByRole('button', { name: 'Edit Windows' }))
    const panel = await screen.findByRole('dialog', { name: 'Edit deal' })
    const name = within(panel).getByRole<HTMLInputElement>('textbox', { name: 'Name' })
    expect(name.value).toBe('Windows')
    await user.type(name, ' and doors')
    await user.click(within(panel).getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Deal saved')).toBeTruthy()
    const saved = sent.find((request) => request.method === 'PATCH')
    expect(saved?.body).toMatchObject({ name: 'Windows and doors', value: 48_000 })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  test('Delete says what will happen, then deletes', async () => {
    let list = deals
    const { user, sent } = await show('/deals', {
      'GET /deals': () => list,
      'DELETE /deals/1': () => {
        list = deals.slice(1)
        return undefined
      },
    })
    await user.click(screen.getByRole('button', { name: 'Delete Windows' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Windows?' })
    expect(dialog.textContent).toContain(
      "2 activities, including 1 open follow-up, and the deal's stage history will be deleted.",
    )
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Deal deleted')).toBeTruthy()
    expect(sent.filter((request) => request.method === 'DELETE')).toEqual([
      { method: 'DELETE', path: '/deals/1', body: undefined },
    ])
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Windows' })).toBeNull())
  })

  test('cancelling a delete sends nothing', async () => {
    const { user, sent } = await show()
    await user.click(screen.getByRole('button', { name: 'Delete Solar' }))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog.textContent).toContain('Nothing else is linked to it.')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(sent.every((request) => request.method === 'GET')).toBe(true)
  })
})

describe('before there is a table', () => {
  test('says there are no deals yet', async () => {
    await show('/deals', { 'GET /deals': [] })
    expect(screen.getByText('No deals yet')).toBeTruthy()
    expect(screen.getByText('Add your first one with the button above.')).toBeTruthy()
  })

  test('shows that it is loading', () => {
    fakeApi({ 'GET /deals': () => new Promise(() => {}) })
    renderAt(<Deals />)
    expect(screen.getByRole('status').textContent).toBe('Loading')
  })

  test('offers to try again when the deals cannot be loaded', async () => {
    let reply: unknown = failure(500)
    fakeApi({ 'GET /deals': () => reply })
    const { user } = renderAt(<Deals />)
    expect((await screen.findByRole('alert')).textContent).toBe("Couldn't load deals")
    reply = deals
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name: 'Solar' })).toBeTruthy()
  })
})
