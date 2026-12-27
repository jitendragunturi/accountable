import { createColumnHelper } from '@tanstack/react-table'
import { screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { renderAt } from '../testing'
import { compareText, DataTable, tableFeatureSet } from './DataTable'

type Row = { name: string }

const column = createColumnHelper<typeof tableFeatureSet, Row>()
const columns = column.columns([
  column.accessor('name', { id: 'name', header: 'Name', sortFn: compareText }),
  column.display({ id: 'note', header: 'Note', cell: () => 'ok' }),
])

const rows = (count: number) => Array.from({ length: count }, (_, i) => ({ name: `Row ${i + 1}` }))

const show = (data: Row[], address = '/') =>
  renderAt(
    <DataTable
      name="things"
      rows={data}
      columns={columns}
      searchText={(row) => [row.name]}
      initialSort={{ id: 'name', desc: false }}
    />,
    { at: address },
  )

const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
const firstName = () => within(screen.getAllByRole('row')[1]).getAllByRole('cell')[0].textContent
const range = (text: string) =>
  screen.getByText((_, element) => element?.tagName === 'P' && element.textContent === text)

describe('pages', () => {
  test('say which rows are shown and move back and forward', async () => {
    const { user, router } = show(rows(120))
    expect(range('1-50 of 120')).toBeTruthy()
    expect(button('Previous').disabled).toBe(true)
    await user.click(button('Next'))
    await user.click(button('Next'))
    expect(range('101-120 of 120')).toBeTruthy()
    expect(button('Next').disabled).toBe(true)
    await user.click(button('Previous'))
    expect(range('51-100 of 120')).toBeTruthy()
    expect(router.state.location.search).toBe('?page=2')
  })

  test('stop at the last one when the address asks for more', () => {
    show(rows(60), '/?page=9')
    expect(range('51-60 of 60')).toBeTruthy()
    expect(firstName()).toBe('Row 51')
  })

  test('have no buttons when everything fits', () => {
    show(rows(50))
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull()
  })
})

test('the sorted heading says which way, and only sortable headings are buttons', async () => {
  const { user, router } = show(rows(3))
  const name = () => screen.getByRole('columnheader', { name: 'Name' })
  expect(name().getAttribute('aria-sort')).toBe('ascending')
  await user.click(button('Name'))
  expect(name().getAttribute('aria-sort')).toBe('descending')
  expect(firstName()).toBe('Row 3')
  expect(router.state.location.search).toBe('?sort=name&dir=desc')
  const note = screen.getByRole('columnheader', { name: 'Note' })
  expect(within(note).queryByRole('button')).toBeNull()
  expect(note.getAttribute('aria-sort')).toBeNull()
})
