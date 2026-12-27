import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { failure, fakeApi, renderAt } from '@/testing'
import type { Contact, Deal, Organization } from '@/lib/types'
import { DealForm } from './DealForm'

const TODAY = '2026-12-23'

const stored = { created_at: '2026-01-05T09:00:00', updated_at: '2026-01-05T09:00:00' }

const organization = (id: number, name: string): Organization => ({
  ...stored,
  id,
  name,
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  deal_count: 0,
  open_deal_count: 0,
  open_value: 0,
})

const contact = (id: number, name: string, organization_id: number | null): Contact => ({
  ...stored,
  id,
  name,
  email: null,
  phone: null,
  job_title: null,
  status: 'Lead',
  organization_id,
  organization_name: null,
  deal_count: 0,
  activity_count: 0,
  open_follow_up_count: 0,
})

const deal = (changes: Partial<Deal> = {}): Deal => ({
  ...stored,
  id: 7,
  name: 'Renewal',
  organization_id: 1,
  organization_name: 'Acme',
  contact_id: 11,
  contact_name: 'Ann Able',
  stage: 'Proposal',
  value: 48000,
  probability: 60,
  close_date: '2027-02-10',
  expected_close_date: '2027-02-10',
  position: 0,
  activity_count: 0,
  open_follow_up_count: 0,
  stage_change_count: 0,
  ...changes,
})

const won = () =>
  deal({
    stage: 'Won',
    probability: 100,
    close_date: '2026-11-30',
    expected_close_date: '2027-01-15',
  })

const lists = {
  'GET /organizations': [organization(1, 'Acme'), organization(2, 'Borealis')],
  'GET /contacts': [
    contact(11, 'Ann Able', 1),
    contact(12, 'Ben Bright', 2),
    contact(13, 'Cat Cole', null),
  ],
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

type Props = Omit<Parameters<typeof DealForm>[0], 'onClose'>

async function open(props: Props = {}, replies: Record<string, unknown> = {}) {
  const sent = fakeApi({ ...lists, ...replies })
  const onClose = vi.fn()
  const { user } = renderAt(<DealForm {...props} onClose={onClose} />)
  await screen.findByRole('dialog')
  const save = () =>
    user.click(screen.getByRole('button', { name: props.deal ? 'Save changes' : 'Add deal' }))
  const choose = (label: string, option: string) =>
    user.selectOptions(screen.getByLabelText(label), option)
  const type = async (label: string, text: string) => {
    await user.clear(screen.getByLabelText(label))
    await user.type(screen.getByLabelText(label), text)
  }
  return { sent, onClose, user, save, choose, type }
}

const box = (label: string) => screen.getByLabelText<HTMLInputElement>(label)
const shown = (label: string) => box(label).value
const selected = (label: string) =>
  screen.getByLabelText<HTMLSelectElement>(label).selectedOptions[0].textContent
const note = (label: string) => {
  const id = box(label).getAttribute('aria-describedby')
  return id ? document.getElementById(id)?.textContent : undefined
}
const enterDate = (date: string) => fireEvent.change(box('Close date'), { target: { value: date } })
const offered = (parent: HTMLElement) =>
  within(parent)
    .getAllByRole('option')
    .map((option) => option.textContent)
const changes = (sent: { method: string }[]) => sent.filter((request) => request.method !== 'GET')

describe('opening', () => {
  test('waits for both lists before showing the form', async () => {
    let arrive: (contacts: Contact[]) => void = () => {}
    const contacts = new Promise<Contact[]>((resolve) => (arrive = resolve))
    const sent = fakeApi({ ...lists, 'GET /contacts': () => contacts })
    renderAt(<DealForm onClose={vi.fn()} />)
    await waitFor(() => expect(sent).toHaveLength(2))
    expect(screen.queryByRole('dialog')).toBeNull()

    arrive([])
    expect(await screen.findByRole('dialog', { name: 'Add deal' })).toBeTruthy()
  })

  test.each(['GET /organizations', 'GET /contacts'])(
    'closes and says why when %s fails',
    async (request) => {
      fakeApi({ ...lists, [request]: failure(500) })
      const onClose = vi.fn()
      renderAt(<DealForm onClose={onClose} />)
      expect(await screen.findByText("Couldn't open the form. Try again")).toBeTruthy()
      expect(onClose).toHaveBeenCalled()
      expect(screen.queryByRole('dialog')).toBeNull()
    },
  )
})

describe('adding', () => {
  test('starts as New with its usual probability and nothing else chosen', async () => {
    await open()
    expect(selected('Stage')).toBe('New')
    expect(shown('Probability %')).toBe('10')
    expect(shown('Close date')).toBe('')
    expect(selected('Organization')).toBe('Choose one')
    expect(selected('Main contact')).toBe('None')
  })

  test('says what is missing and sends nothing', async () => {
    const { sent, save, onClose } = await open()
    await save()
    expect(note('Name')).toBe('Enter a name')
    expect(note('Organization')).toBe('Choose an organization')
    expect(note('Value in dollars')).toBe('Enter a whole number of dollars, 0 or more')
    expect(changes(sent)).toEqual([])
    expect(onClose).not.toHaveBeenCalled()
  })

  test('saves a new deal, accepting a dollar sign and commas', async () => {
    const { sent, save, choose, type, onClose } = await open({}, { 'POST /deals': {} })
    await type('Name', '  Rollout  ')
    await choose('Organization', 'Borealis')
    await type('Value in dollars', '$12,500')
    await save()
    expect(await screen.findByText('Deal added')).toBeTruthy()
    expect(changes(sent)).toEqual([
      {
        method: 'POST',
        path: '/deals',
        body: {
          name: 'Rollout',
          organization_id: 2,
          contact_id: null,
          stage: 'New',
          value: 12500,
          probability: 10,
          close_date: null,
        },
      },
    ])
    expect(onClose).toHaveBeenCalled()
  })

  test.each(['-5', '12.50', '1234567890123', 'lots'])('rejects the value %s', async (value) => {
    const { save, type } = await open()
    await type('Value in dollars', value)
    await save()
    expect(note('Value in dollars')).toBe('Enter a whole number of dollars, 0 or more')
  })

  test.each(['101', '-1', '2.5', 'half'])('rejects the probability %s', async (probability) => {
    const { save, type } = await open()
    await type('Probability %', probability)
    await save()
    expect(note('Probability %')).toBe('Enter a whole number from 0 to 100')
  })

  test.each([
    ['Qualified', '25', ''],
    ['Negotiation', '75', ''],
    ['Won', '100', TODAY],
    ['Lost', '0', TODAY],
  ] as const)('opened at %s fills in that stage', async (stage, probability, closes) => {
    await open({ stage })
    expect(selected('Stage')).toBe(stage)
    expect(shown('Probability %')).toBe(probability)
    expect(shown('Close date')).toBe(closes)
  })

  test("fills in the organization and contact of the record's page", async () => {
    const { sent, save, type } = await open(
      { organizationId: 2, contactId: 12 },
      { 'POST /deals': {} },
    )
    expect(selected('Organization')).toBe('Borealis')
    expect(selected('Main contact')).toBe('Ben Bright')

    await type('Name', 'Rollout')
    await type('Value in dollars', '0')
    await save()
    await waitFor(() => expect(changes(sent)).toHaveLength(1))
    expect(changes(sent)[0]).toMatchObject({
      body: { organization_id: 2, contact_id: 12, value: 0 },
    })
  })
})

describe('main contact', () => {
  test('lists everyone until an organization is chosen', async () => {
    await open()
    const contacts = box('Main contact')
    expect(within(contacts).queryByRole('group')).toBeNull()
    expect(offered(contacts)).toEqual(['None', 'Ann Able', 'Ben Bright', 'Cat Cole'])
  })

  test("lists the chosen organization's own people first", async () => {
    const { choose } = await open()
    await choose('Organization', 'Borealis')
    const contacts = box('Main contact')
    const own = within(contacts).getByRole('group', { name: 'At this organization' })
    const others = within(contacts).getByRole('group', { name: 'Everyone else' })
    expect(offered(own)).toEqual(['Ben Bright'])
    expect(offered(others)).toEqual(['Ann Able', 'Cat Cole'])
  })

  test('keeps the chosen person when the organization changes', async () => {
    const { choose } = await open()
    await choose('Main contact', 'Cat Cole')
    await choose('Organization', 'Acme')
    expect(selected('Main contact')).toBe('Cat Cole')
  })
})

describe('choosing a stage', () => {
  test.each([
    ['Won', '100'],
    ['Lost', '0'],
  ])('%s fills in today and fixes the probability', async (stage, probability) => {
    const { choose } = await open()
    await choose('Stage', stage)
    expect(shown('Probability %')).toBe(probability)
    expect(box('Probability %').readOnly).toBe(true)
    expect(note('Probability %')).toBe(`Fixed for ${stage} deals`)
    expect(shown('Close date')).toBe(TODAY)
    expect(box('Close date').max).toBe(TODAY)
  })

  test('an open stage leaves probability and close date free', async () => {
    const { choose } = await open()
    await choose('Stage', 'Proposal')
    expect(shown('Probability %')).toBe('50')
    expect(box('Probability %').readOnly).toBe(false)
    expect(note('Probability %')).toBeUndefined()
    expect(box('Close date').max).toBe('')
  })

  test('going from Won back to an open stage brings back the expected date', async () => {
    const { choose } = await open()
    enterDate('2027-03-01')
    await choose('Stage', 'Won')
    expect(shown('Close date')).toBe(TODAY)
    await choose('Stage', 'Lost')
    await choose('Stage', 'Qualified')
    expect(shown('Close date')).toBe('2027-03-01')
    expect(shown('Probability %')).toBe('25')
  })

  test('keeps an expected date while moving between open stages', async () => {
    const { choose } = await open()
    enterDate('2027-03-01')
    await choose('Stage', 'Negotiation')
    expect(shown('Close date')).toBe('2027-03-01')
  })

  test('saves a probability typed after choosing the stage', async () => {
    const { sent, save, choose, type } = await open({ organizationId: 1 }, { 'POST /deals': {} })
    await type('Name', 'Rollout')
    await type('Value in dollars', '100')
    await choose('Stage', 'Proposal')
    await type('Probability %', '65')
    await save()
    await waitFor(() => expect(changes(sent)).toHaveLength(1))
    expect(changes(sent)[0]).toMatchObject({ body: { stage: 'Proposal', probability: 65 } })
  })

  test.each([
    ['', 'Enter the close date'],
    ['2026-12-24', "A closed deal's close date can't be in the future"],
  ])('a won deal cannot close on "%s"', async (date, message) => {
    const { sent, save, choose } = await open()
    await choose('Stage', 'Won')
    enterDate(date)
    await save()
    expect(note('Close date')).toBe(message)
    expect(changes(sent)).toEqual([])
  })
})

describe('editing', () => {
  test('shows the deal and saves changes to it', async () => {
    const { sent, save, type, onClose } = await open({ deal: deal() }, { 'PATCH /deals/7': {} })
    expect(screen.getByRole('dialog', { name: 'Edit deal' })).toBeTruthy()
    expect(shown('Name')).toBe('Renewal')
    expect(selected('Organization')).toBe('Acme')
    expect(selected('Main contact')).toBe('Ann Able')
    expect(selected('Stage')).toBe('Proposal')
    expect(shown('Value in dollars')).toBe('48000')
    expect(shown('Probability %')).toBe('60')
    expect(shown('Close date')).toBe('2027-02-10')

    await type('Value in dollars', '50,000')
    await save()
    expect(await screen.findByText('Deal saved')).toBeTruthy()
    expect(changes(sent)).toEqual([
      {
        method: 'PATCH',
        path: '/deals/7',
        body: {
          name: 'Renewal',
          organization_id: 1,
          contact_id: 11,
          stage: 'Proposal',
          value: 50000,
          probability: 60,
          close_date: '2027-02-10',
        },
      },
    ])
    expect(onClose).toHaveBeenCalled()
  })

  test("choosing the deal's own stage again brings back what it had", async () => {
    const { choose } = await open({ deal: deal() })
    await choose('Stage', 'Won')
    expect(shown('Probability %')).toBe('100')
    expect(shown('Close date')).toBe(TODAY)
    await choose('Stage', 'Proposal')
    expect(shown('Probability %')).toBe('60')
    expect(shown('Close date')).toBe('2027-02-10')
  })

  test('reopening brings back the expected date, and closing again restores the deal', async () => {
    const { choose } = await open({ deal: won() })
    await choose('Stage', 'Negotiation')
    expect(shown('Probability %')).toBe('75')
    expect(shown('Close date')).toBe('2027-01-15')
    await choose('Stage', 'Won')
    expect(shown('Close date')).toBe('2026-11-30')
  })

  test('moving from Won to Lost closes it today', async () => {
    const { choose } = await open({ deal: won() })
    await choose('Stage', 'Lost')
    expect(shown('Close date')).toBe(TODAY)
  })

  test('copes with a deal that has no contact or close date', async () => {
    const bare = deal({ contact_id: null, close_date: null, expected_close_date: null })
    const { sent, save } = await open({ deal: bare }, { 'PATCH /deals/7': {} })
    expect(selected('Main contact')).toBe('None')
    expect(shown('Close date')).toBe('')
    await save()
    await waitFor(() => expect(changes(sent)).toHaveLength(1))
    expect(changes(sent)[0]).toMatchObject({ body: { contact_id: null, close_date: null } })
  })

  test('an organization cannot be removed by hand', async () => {
    const { sent, save, choose } = await open({ deal: deal() })
    await choose('Organization', 'Choose one')
    await save()
    expect(note('Organization')).toBe('Choose an organization')
    expect(changes(sent)).toEqual([])
  })

  test('a deal whose organization was deleted saves without one', async () => {
    const orphan = deal({ organization_id: null, organization_name: null })
    const { sent, save } = await open({ deal: orphan }, { 'PATCH /deals/7': {} })
    expect(selected('Organization')).toBe('None')
    await save()
    await waitFor(() => expect(changes(sent)).toHaveLength(1))
    expect(changes(sent)[0]).toMatchObject({ body: { organization_id: null } })
  })

  test('a chosen stage counts as an unsaved change', async () => {
    const { user, choose, onClose } = await open({ deal: deal() })
    await choose('Stage', 'Won')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('alertdialog', { name: 'Discard your changes?' })).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()
  })
})
