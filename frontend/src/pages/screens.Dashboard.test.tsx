import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { failure, fakeApi, renderAt } from '../testing'
import { Dashboard } from './Dashboard'

const won = (month: string, revenue: number, count: number) => ({ month, revenue, count })
const stage = (name: string, count: number, value: number, expected: number) => ({
  stage: name,
  count,
  value,
  expected,
})

const figures = (changes: Record<string, unknown> = {}) => ({
  this_month: { revenue: 48_000, count: 3 },
  last_month: { revenue: 31_500, count: 2 },
  open: { count: 7, value: 120_000, expected: 39_000 },
  months: [won('2026-11', 31_500, 2), won('2026-12', 48_000, 3)],
  pipeline: [
    stage('New', 2, 20_000, 2000),
    stage('Qualified', 3, 40_000, 10_000),
    stage('Proposal', 1, 30_000, 15_000),
    stage('Negotiation', 1, 16_000, 12_000),
  ],
  funnel: [
    { stage: 'New', count: 12, value: 300_000 },
    { stage: 'Won', count: 1, value: 48_000 },
  ],
  follow_ups: [],
  recent: [
    {
      kind: 'activity',
      id: 1,
      type: 'Call',
      at: '2020-06-15T12:00:00Z',
      description: 'Talked through the quote',
      deal_id: 4,
      deal_name: 'Roof repair',
      contact_id: null,
      contact_name: null,
      follow_up_date: null,
      done: false,
    },
    {
      kind: 'activity',
      id: 2,
      type: 'Email',
      at: '2020-06-14T12:00:00Z',
      description: 'Sent the brochure',
      deal_id: null,
      deal_name: null,
      contact_id: 9,
      contact_name: 'Ada Byron',
      follow_up_date: null,
      done: false,
    },
    {
      kind: 'stage_change',
      id: 1,
      at: '2020-06-13T12:00:00Z',
      description: 'Moved from New to Qualified',
      deal_id: 5,
      deal_name: 'New boiler',
    },
  ],
  ...changes,
})

async function show(data = figures()) {
  const sent = fakeApi({
    'GET /dashboard': data,
    'GET /organizations': [],
    'GET /contacts': [],
  })
  const view = renderAt(<Dashboard />)
  await screen.findByRole('region', { name: 'This month' })
  return { ...view, sent }
}

const region = (name: string) => screen.getByRole('region', { name })
const link = (name: RegExp) => screen.getByRole('link', { name })

afterEach(() => vi.unstubAllGlobals())

describe('headline figures', () => {
  test('show this month beside last month, and what is open', async () => {
    await show()
    expect(link(/^Revenue won this month/).textContent).toContain('$48,000$31,500 last month')
    expect(link(/^Deals won this month/).textContent).toContain('32 last month')
    expect(link(/^Open pipeline/).textContent).toContain('$120,0007 deals')
    expect(link(/^Expected revenue/).textContent).toContain('$39,000')
  })

  test('link to the won deals, latest first, and to the pipeline', async () => {
    await show()
    const wonDeals = '/deals?q=Won&sort=close_date&dir=desc'
    expect(link(/^Revenue won this month/).getAttribute('href')).toBe(wonDeals)
    expect(link(/^Deals won this month/).getAttribute('href')).toBe(wonDeals)
    expect(link(/^Open pipeline/).getAttribute('href')).toBe('/pipeline')
    expect(link(/^Expected revenue/).getAttribute('href')).toBe('/pipeline')
  })

  test('the month charts say what period they cover and list their figures', async () => {
    await show()
    expect(screen.getByRole('heading', { name: 'Revenue won by month, 2026' })).toBeTruthy()
    expect(region('Deals won').textContent).toContain('By month, 2026')
    const revenue = screen.getByRole('list', { name: 'Revenue won by month' })
    expect(
      within(revenue)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Nov 2026: $31,500', 'Dec 2026: $48,000'])
    const deals = screen.getByRole('list', { name: 'Deals won by month' })
    expect(
      within(deals)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Nov 2026: 2', 'Dec 2026: 3'])
  })
})

describe('open pipeline', () => {
  test('has a block for each open stage that opens the pipeline', async () => {
    const { user, router } = await show()
    const blocks = within(region('Open pipeline')).getAllByRole('link')
    expect(blocks.map((block) => block.textContent)).toEqual([
      'New2$20,000$2,000 expected',
      'Qualified3$40,000$10,000 expected',
      'Proposal1$30,000$15,000 expected',
      'Negotiation1$16,000$12,000 expected',
    ])
    expect(region('Open pipeline').textContent).toContain('$120,000 in 7 deals')
    await user.click(blocks[1])
    expect(router.state.location.pathname).toBe('/pipeline')
  })

  test('counts one deal in the singular', async () => {
    await show(figures({ open: { count: 1, value: 500, expected: 50 } }))
    expect(region('Open pipeline').textContent).toContain('$500 in 1 deal')
    expect(region('Open pipeline').textContent).not.toContain('1 deals')
  })
})

describe('recent activity', () => {
  test('lists each entry with its kind, when, and a link to where it belongs', async () => {
    await show()
    const entries = within(region('Recent activity')).getAllByRole('listitem')
    expect(entries.map((entry) => entry.textContent)).toEqual([
      'CallTalked through the quoteRoof repairJun 15, 2020',
      'EmailSent the brochureAda ByronJun 14, 2020',
      'Stage changeMoved from New to QualifiedNew boilerJun 13, 2020',
    ])
    expect(screen.getByRole('link', { name: 'Roof repair' }).getAttribute('href')).toBe('/deals/4')
    expect(screen.getByRole('link', { name: 'Ada Byron' }).getAttribute('href')).toBe('/contacts/9')
  })

  test('says when nothing has been logged', async () => {
    await show(figures({ recent: [] }))
    expect(region('Recent activity').textContent).toContain('Nothing logged yet')
  })
})

test('"Add deal" opens the deal form, which can be closed', async () => {
  const { user } = await show()
  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  const panel = await screen.findByRole('dialog', { name: 'Add deal' })
  await user.click(within(panel).getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('shows that it is loading', () => {
  fakeApi({ 'GET /dashboard': () => new Promise(() => {}) })
  renderAt(<Dashboard />)
  expect(screen.getByRole('status').textContent).toBe('Loading')
})

test('offers to try again when the figures cannot be loaded', async () => {
  let reply: unknown = failure(500)
  fakeApi({ 'GET /dashboard': () => reply })
  const { user } = renderAt(<Dashboard />)
  expect((await screen.findByRole('alert')).textContent).toBe("Couldn't load the dashboard")
  reply = figures()
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('region', { name: 'This month' })).toBeTruthy()
})
