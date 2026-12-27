import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { fakeApi } from './testing'

const stamp = { created_at: '2020-01-01T00:00:00Z', updated_at: '2020-01-01T00:00:00Z' }

beforeEach(() => {
  // The app makes its router as it loads, so each test loads it afresh at its own address
  vi.resetModules()
  fakeApi({
    'GET /organizations': [],
    'GET /contacts': [],
    'GET /deals': [],
    'GET /organizations/1': {
      ...stamp,
      id: 1,
      name: 'Acme',
      website: null,
      industry: null,
      notes: null,
      contacts: [],
      deals: [],
    },
    'GET /contacts/2': {
      ...stamp,
      id: 2,
      name: 'Ada Byron',
      status: 'Lead',
      email: null,
      phone: null,
      job_title: null,
      organization_id: null,
      organization_name: null,
      deals: [],
    },
    'GET /deals/3': {
      ...stamp,
      id: 3,
      name: 'Roof repair',
      stage: 'New',
      value: 100,
      probability: 10,
      close_date: null,
      organization_id: null,
      organization_name: null,
      contact_id: null,
      contact_name: null,
    },
    'GET /contacts/2/timeline': [],
    'GET /deals/3/timeline': [],
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

async function open(address: string) {
  window.history.pushState({}, '', address)
  const { App } = await import('./App')
  render(<App />)
  return userEvent.setup()
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const sections = () => within(screen.getByRole('navigation', { name: 'Sections' }))
const current = () =>
  sections()
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent)

describe('addresses', () => {
  test.each([
    ['/', 'Dashboard'],
    ['/organizations', 'Organizations'],
    ['/organizations/1', 'Acme'],
    ['/contacts', 'Contacts'],
    ['/contacts/2', 'Ada Byron'],
    ['/deals', 'Deals'],
    ['/deals/3', 'Roof repair'],
    ['/pipeline', 'Pipeline'],
    ['/nowhere', 'Not found'],
  ])('%s shows %s beside the sidebar', async (address, title) => {
    await open(address)
    expect(await screen.findByRole('heading', { name: title })).toBeTruthy()
    expect(sections().getAllByRole('link')).toHaveLength(5)
  })
})

test('the sidebar moves between sections and marks the one being shown', async () => {
  const user = await open('/')
  expect(await heading('Dashboard')).toBeTruthy()
  expect(current()).toEqual(['Dashboard'])
  for (const name of ['Organizations', 'Contacts', 'Deals', 'Pipeline', 'Dashboard']) {
    await user.click(sections().getByRole('link', { name }))
    expect(await heading(name)).toBeTruthy()
    expect(current()).toEqual([name])
  }
})

test("a record's page keeps its section marked", async () => {
  await open('/contacts/2')
  expect(current()).toEqual(['Contacts'])
  expect(screen.getByText('Every customer, in one place')).toBeTruthy()
})
