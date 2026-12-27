import { createColumnHelper } from '@tanstack/react-table'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { expect, test } from 'vitest'
import { compareText, DataTable, tableFeatureSet } from './DataTable'

type Row = { name: string; industry: string | null; count: number }

const column = createColumnHelper<typeof tableFeatureSet, Row>()
const columns = column.columns([
  column.accessor('name', { id: 'name', header: 'Name', sortFn: compareText }),
  column.accessor((row) => row.industry ?? undefined, {
    id: 'industry',
    header: 'Industry',
    sortFn: compareText,
    sortUndefined: 'last',
  }),
  column.accessor('count', { id: 'count', header: 'Count', sortDescFirst: false }),
])

const rows: Row[] = [
  { name: 'beta', industry: 'Retail', count: 10 },
  { name: 'Alpha', industry: null, count: 9 },
  { name: 'gamma', industry: 'education', count: 100 },
]

function show(data: Row[] = rows, address = '/') {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <DataTable
            name="things"
            rows={data}
            columns={columns}
            searchText={(row) => [row.name, row.industry]}
            initialSort={{ id: 'name', desc: false }}
          />
        ),
      },
    ],
    { initialEntries: [address] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)

const heading = (name: string) => screen.getByRole('button', { name })

test('first sorted by name, ignoring case', () => {
  show()
  expect(names()).toEqual(['Alpha', 'beta', 'gamma'])
})

test('headings sort up and down, with blanks always last', async () => {
  show()
  await userEvent.click(heading('Industry'))
  expect(names()).toEqual(['gamma', 'beta', 'Alpha'])
  await userEvent.click(heading('Industry'))
  expect(names()).toEqual(['beta', 'gamma', 'Alpha'])
})

test('numbers sort by size', async () => {
  show()
  await userEvent.click(heading('Count'))
  expect(names()).toEqual(['Alpha', 'beta', 'gamma'])
  await userEvent.click(heading('Count'))
  expect(names()).toEqual(['gamma', 'beta', 'Alpha'])
})

test('search matches any part of the listed text, ignoring case', async () => {
  const router = show()
  const box = screen.getByRole('searchbox', { name: 'Search things' })
  await userEvent.type(box, 'EDUC')
  expect(names()).toEqual(['gamma'])
  expect(router.state.location.search).toBe('?q=EDUC')
  await userEvent.clear(box)
  await userEvent.type(box, 'lph')
  expect(names()).toEqual(['Alpha'])
})

test('says when nothing matches', async () => {
  show()
  await userEvent.type(screen.getByRole('searchbox'), 'zzz')
  expect(screen.getByText('No things match your search')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Clear search' }))
  expect(names()).toHaveLength(3)
})

test('says when there is nothing yet', () => {
  show([])
  expect(screen.getByText('No things yet')).toBeTruthy()
})

test('shows 50 rows to a page and keeps the view in the address', async () => {
  const many = Array.from({ length: 120 }, (_, i) => ({
    name: `Row ${i + 1}`,
    industry: null,
    count: i,
  }))
  const router = show(many, '/?sort=count&dir=desc&page=2')
  expect(names()).toHaveLength(50)
  expect(names()[0]).toBe('Row 70')
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(names()).toHaveLength(20)
  expect(router.state.location.search).toBe('?sort=count&dir=desc&page=3')
  // A new search starts at the first page
  await userEvent.type(screen.getByRole('searchbox'), 'Row 1')
  expect(router.state.location.search).not.toContain('page')
})

test('ignores an address that makes no sense', () => {
  show(rows, '/?sort=nothing&page=-4')
  expect(names()).toEqual(['Alpha', 'beta', 'gamma'])
})
