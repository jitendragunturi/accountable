import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { failure, fakeApi, renderAt } from '../testing'
import { Pipeline } from './Pipeline'

const deal = (id: number, name: string, fields: Record<string, unknown> = {}) => ({
  id,
  name,
  organization_id: 1,
  organization_name: 'Acme',
  contact_id: null,
  contact_name: null,
  stage: 'New',
  value: 1000,
  probability: 10,
  close_date: '2999-03-04',
  expected_close_date: '2999-03-04',
  position: 0,
  ...fields,
})

const board = () => [
  deal(1, 'Roof repair', { value: 2000 }),
  deal(2, 'New boiler', { position: 1, value: 3000, organization_name: null, close_date: null }),
  deal(3, 'Solar panels', {
    stage: 'Qualified',
    value: 8000,
    probability: 25,
    close_date: '2000-01-05',
  }),
  deal(4, 'Fit-out', { stage: 'Won', value: 500, probability: 100, close_date: '2000-02-01' }),
]

const NAMES = ['Roof repair', 'New boiler', 'Solar panels', 'Fit-out']
const STAGES = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']

const column = (stage: string) => screen.getByRole('region', { name: stage })

/** The deals in a column, top to bottom */
const cardsIn = (stage: string) => {
  const text = column(stage).textContent ?? ''
  return NAMES.filter((name) => text.includes(name)).sort(
    (a, b) => text.indexOf(a) - text.indexOf(b),
  )
}

async function show(replies: Record<string, unknown> = {}) {
  const sent = fakeApi({
    'GET /deals': board(),
    'GET /organizations': [{ id: 1, name: 'Acme' }],
    'GET /contacts': [],
    ...replies,
  })
  const view = renderAt(<Pipeline />, { path: '/pipeline' })
  await screen.findByRole('group', { name: 'Open deals' })
  return { ...view, sent }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the board', () => {
  test('has a column for each stage, with its number of deals and totals', async () => {
    await show()
    const columns = screen.getAllByRole('region').slice(0, STAGES.length)
    expect(columns.map((region) => region.getAttribute('aria-label'))).toEqual(STAGES)
    const first = column('New')
    expect(within(first).getByRole('heading', { name: 'New 2' })).toBeTruthy()
    expect(first.textContent).toContain('$5,000')
    expect(first.textContent).toContain('$500 expected')
    expect(column('Qualified').textContent).toContain('$2,000 expected')
  })

  test('leaves what is expected off the closed columns', async () => {
    await show()
    expect(column('Won').textContent).toContain('$500')
    expect(column('Won').textContent).not.toContain('expected')
    expect(column('Lost').textContent).not.toContain('expected')
  })

  test('totals the open deals above the columns', async () => {
    await show()
    const strip = screen.getByRole('group', { name: 'Open deals' })
    expect(strip.textContent).toContain('$13,000open value')
    expect(strip.textContent).toContain('$2,500expected revenue')
    expect(strip.textContent).toContain('3open deals')
  })

  test('shows what each card is about, and says what is missing', async () => {
    await show()
    const first = column('New').textContent
    expect(first).toContain('Acme')
    expect(first).toContain('Mar 4, 2999')
    expect(first).toContain('10%')
    expect(first).toContain('No organization')
    expect(first).toContain('No date')
  })

  test('marks only open deals past their close date as late', async () => {
    await show()
    expect(within(column('Qualified')).getByText('Late')).toBeTruthy()
    expect(within(column('Won')).queryByText('Late')).toBeNull()
    expect(within(column('New')).queryByText('Late')).toBeNull()
  })

  test('says what to do when there are no deals', async () => {
    await show({ 'GET /deals': [] })
    expect(screen.getByText('No deals yet. Add one with any "+" button below.')).toBeTruthy()
  })

  test('shows that it is loading', async () => {
    fakeApi({ 'GET /deals': () => new Promise(() => {}) })
    renderAt(<Pipeline />)
    expect(screen.getByRole('status').textContent).toBe('Loading')
  })

  test('offers to try again when the deals cannot be loaded', async () => {
    let reply: unknown = failure(500)
    fakeApi({ 'GET /deals': () => reply })
    const { user } = renderAt(<Pipeline />)
    expect((await screen.findByRole('alert')).textContent).toBe("Couldn't load the pipeline")
    reply = board()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Roof repair')).toBeTruthy()
  })
})

describe('opening and adding', () => {
  test('a click on a card opens the deal', async () => {
    const { user, router } = await show()
    await user.click(screen.getByText('Solar panels'))
    expect(router.state.location.pathname).toBe('/deals/3')
  })

  test.each(STAGES)('the "+" on %s adds a deal at that stage', async (stage) => {
    const { user } = await show()
    await user.click(screen.getByRole('button', { name: `Add deal in ${stage}` }))
    const panel = await screen.findByRole('dialog', { name: 'Add deal' })
    expect(within(panel).getByRole<HTMLSelectElement>('combobox', { name: 'Stage' }).value).toBe(
      stage,
    )
  })

  test("the page's button adds a deal at New, and the form can be closed", async () => {
    const { user } = await show()
    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    const panel = await screen.findByRole('dialog', { name: 'Add deal' })
    expect(within(panel).getByRole<HTMLSelectElement>('combobox', { name: 'Stage' }).value).toBe(
      'New',
    )
    await user.click(within(panel).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

const SPACE = 32
const ESCAPE = 27
const UP = 38
const RIGHT = 39
const DOWN = 40

const box = (x: number, y: number, width: number, height: number) =>
  DOMRect.fromRect({ x, y, width, height })

const COLUMN = 200
const CARD = 100

/** jsdom lays nothing out, so the columns sit side by side with their cards stacked */
function layOut() {
  const droppables = () => [...document.querySelectorAll('[data-rfd-droppable-id]')]
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const list = this.closest('[data-rfd-droppable-id]')
    if (!list) return box(0, 0, 0, 0)
    const x = droppables().indexOf(list) * COLUMN
    if (this === list) return box(x, 0, COLUMN, 600)
    const card = this.closest('[data-rfd-draggable-id]')
    if (!card) return box(0, 0, 0, 0)
    const y = [...list.querySelectorAll('[data-rfd-draggable-id]')].indexOf(card) * CARD
    return box(x, y, COLUMN, CARD)
  })
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(COLUMN * 6)
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800)
}

/** The part of a card that takes the keyboard */
function handleOf(name: string): HTMLElement {
  const card = screen.getByText(name).closest('[data-rfd-draggable-id]')!
  const selector = '[data-rfd-drag-handle-draggable-id]'
  return card.matches(selector) ? (card as HTMLElement) : card.querySelector(selector)!
}

async function press(keyCode: number) {
  await act(async () => {
    fireEvent.keyDown(document.activeElement!, { keyCode })
    await new Promise((resolve) => setTimeout(resolve, 50))
  })
}

async function carry(name: string, ...arrows: number[]) {
  act(() => handleOf(name).focus())
  for (const key of [SPACE, ...arrows, SPACE]) await press(key)
}

const moves = (sent: { method: string; path: string; body: unknown }[]) =>
  sent.filter((request) => request.method === 'POST')

describe('by keyboard', () => {
  beforeEach(layOut)

  test('Enter on a card opens the deal', async () => {
    const { user, router } = await show()
    act(() => handleOf('Fit-out').focus())
    await user.keyboard('{Enter}')
    expect(router.state.location.pathname).toBe('/deals/4')
  })

  test('other keys do not open a card', async () => {
    const { user, router } = await show()
    act(() => handleOf('Fit-out').focus())
    await user.keyboard('a')
    expect(router.state.location.pathname).toBe('/pipeline')
  })

  test('a card moved down its column stays there and is saved', async () => {
    let deals = board()
    const { sent, router } = await show({
      'GET /deals': () => deals,
      'POST /deals/1/move': () => {
        deals = deals.map((d) => (d.id < 3 ? { ...d, position: d.id === 1 ? 1 : 0 } : d))
        return {}
      },
    })
    await carry('Roof repair', DOWN)
    await waitFor(() => expect(cardsIn('New')).toEqual(['New boiler', 'Roof repair']))
    await waitFor(() =>
      expect(moves(sent)).toEqual([
        { method: 'POST', path: '/deals/1/move', body: { stage: 'New', before_id: null } },
      ]),
    )
    expect(router.state.location.pathname).toBe('/pipeline')
  })

  test('a card moved up says which card it now sits above', async () => {
    const { sent } = await show({ 'POST /deals/2/move': () => new Promise(() => {}) })
    await carry('New boiler', UP)
    await waitFor(() => expect(cardsIn('New')).toEqual(['New boiler', 'Roof repair']))
    expect(moves(sent)[0].body).toEqual({ stage: 'New', before_id: 1 })
  })

  test('a card moved to another column changes it and the figures before it is saved', async () => {
    const { sent } = await show({ 'POST /deals/1/move': () => new Promise(() => {}) })
    await carry('Roof repair', RIGHT)
    await waitFor(() => expect(cardsIn('Qualified')).toContain('Roof repair'))
    expect(cardsIn('New')).toEqual(['New boiler'])
    expect(within(column('New')).getByRole('heading', { name: 'New 1' })).toBeTruthy()
    expect(within(column('Qualified')).getByRole('heading', { name: 'Qualified 2' })).toBeTruthy()
    // Roof repair now counts at 25%
    expect(column('Qualified').textContent).toContain('$2,500 expected')
    expect(moves(sent)[0].body).toMatchObject({ stage: 'Qualified' })
  })

  test('a move that cannot be saved puts the card back and says so', async () => {
    let refuse = () => {}
    await show({
      'POST /deals/1/move': () =>
        new Promise((resolve) => {
          refuse = () => resolve(failure(500))
        }),
    })
    await carry('Roof repair', DOWN)
    await waitFor(() => expect(cardsIn('New')).toEqual(['New boiler', 'Roof repair']))
    await act(async () => refuse())
    expect(
      await screen.findByText("Couldn't save that move, so the card is back where it was"),
    ).toBeTruthy()
    expect(cardsIn('New')).toEqual(['Roof repair', 'New boiler'])
  })

  test('dropping a card where it was saves nothing', async () => {
    const { sent } = await show()
    await carry('Roof repair')
    expect(moves(sent)).toEqual([])
    expect(cardsIn('New')).toEqual(['Roof repair', 'New boiler'])
  })

  test('Escape puts a carried card back, saving nothing', async () => {
    const { sent, router } = await show()
    act(() => handleOf('Roof repair').focus())
    await press(SPACE)
    await press(DOWN)
    await press(ESCAPE)
    expect(moves(sent)).toEqual([])
    expect(cardsIn('New')).toEqual(['Roof repair', 'New boiler'])
    expect(router.state.location.pathname).toBe('/pipeline')
  })
})
