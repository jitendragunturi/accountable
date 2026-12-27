import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, expect, test, vi } from 'vitest'
import { Contacts } from './Contacts'

afterEach(() => vi.unstubAllGlobals())

const contact = (id: number, name: string, status: string) => ({
  id,
  name,
  status,
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
})

test('filters by status, each with a count', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json([
      contact(1, 'Ada', 'Lead'),
      contact(2, 'Bo', 'Customer'),
      contact(3, 'Cy', 'Lead'),
    ]),
  )
  const router = createMemoryRouter([{ path: '/', element: <Contacts /> }])
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  const filter = within(await screen.findByRole('group', { name: 'Status' }))
  expect(filter.getAllByRole('button').map((button) => button.textContent)).toEqual([
    'All 3',
    'Lead 2',
    'Qualified 0',
    'Customer 1',
  ])
  await userEvent.click(filter.getByRole('button', { name: 'Customer 1' }))
  expect(screen.getAllByRole('row')).toHaveLength(2)
  expect(router.state.location.search).toBe('?status=Customer')
  await userEvent.click(filter.getByRole('button', { name: 'Qualified 0' }))
  expect(screen.getByText('No contacts match your search')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Clear search and filter' }))
  expect(screen.getAllByRole('row')).toHaveLength(4)
})
