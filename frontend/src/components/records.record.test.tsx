import { screen } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { ContactPage } from '@/pages/ContactPage'
import { DealPage } from '@/pages/DealPage'
import { OrganizationPage } from '@/pages/OrganizationPage'
import { failure, fakeApi, renderAt } from '@/testing'

afterEach(() => vi.unstubAllGlobals())

const record = {
  id: 1,
  name: 'Northwind',
  status: 'Lead',
  stage: 'New',
  value: 0,
  probability: 10,
  close_date: null,
  contacts: [],
  deals: [],
}

describe.each([
  { what: 'organization', collection: 'organizations', Page: OrganizationPage },
  { what: 'contact', collection: 'contacts', Page: ContactPage },
  { what: 'deal', collection: 'deals', Page: DealPage },
])('the $what page', ({ what, collection, Page }) => {
  const openAt = (id: string) =>
    renderAt(<Page />, { path: `/${collection}/:id`, at: `/${collection}/${id}` })
  const notFound = () => screen.findByRole('heading', { name: 'Not found' })
  const replies = (reply: unknown) => ({
    [`GET /${collection}/1`]: reply,
    [`GET /${collection}/1/timeline`]: [],
  })

  test('says it is loading until the record arrives', async () => {
    let arrive: (record: object) => void = () => {}
    fakeApi(replies(() => new Promise((resolve) => (arrive = resolve))))
    openAt('1')

    expect(screen.getByRole('status').textContent).toBe('Loading')
    arrive(record)

    expect(await screen.findByRole('heading', { level: 1, name: 'Northwind' })).toBeTruthy()
  })

  test('says Not found for a record that no longer exists', async () => {
    fakeApi({})
    openAt('1')

    expect(await notFound()).toBeTruthy()
  })

  test.each(['abc', '0', '-2', '1.5'])(
    'says Not found for the address ending "%s", without asking the server',
    async (id) => {
      const sent = fakeApi({})
      openAt(id)

      expect(await notFound()).toBeTruthy()
      expect(sent).toEqual([])
    },
  )

  test('offers to try again when the record cannot be loaded', async () => {
    let reply: unknown = failure(500)
    fakeApi(replies(() => reply))
    const { user } = openAt('1')

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe(`Couldn't load this ${what}`)
    reply = record
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Northwind' })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
