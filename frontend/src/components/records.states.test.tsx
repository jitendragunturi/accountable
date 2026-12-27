import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { Empty, LoadError, Loading, PageHeader, Panel } from './states'

test('the loading state is announced', () => {
  render(<Loading />)

  expect(screen.getByRole('status').textContent).toBe('Loading')
})

test('the error state says what failed and offers to try again', async () => {
  const retry = vi.fn()
  render(<LoadError what="the deals" onRetry={retry} />)

  expect(screen.getByRole('alert').textContent).toBe("Couldn't load the deals")
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

  expect(retry).toHaveBeenCalledOnce()
})

test('the empty state shows its title and what to do next', () => {
  render(
    <Panel>
      <Empty title="No contacts yet">
        <p>Add one to get started.</p>
      </Empty>
    </Panel>,
  )

  expect(screen.getByText('No contacts yet')).toBeTruthy()
  expect(screen.getByText('Add one to get started.')).toBeTruthy()
})

test('a page header shows the title and its main action', () => {
  render(<PageHeader title="Deals" action={<button type="button">Add deal</button>} />)

  expect(screen.getByRole('heading', { level: 1, name: 'Deals' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Add deal' })).toBeTruthy()
})
