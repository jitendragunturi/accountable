import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, expect, test, vi } from 'vitest'
import { OrganizationForm } from './OrganizationForm'

afterEach(() => vi.unstubAllGlobals())

function show() {
  const onClose = vi.fn()
  const router = createMemoryRouter([
    { path: '/', element: <OrganizationForm industries={['Retail']} onClose={onClose} /> },
  ])
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return {
    onClose,
    save: () => userEvent.click(screen.getByRole('button', { name: 'Add organization' })),
  }
}

test('says how to fix a blank name, beside the field', async () => {
  const request = vi.fn()
  vi.stubGlobal('fetch', request)
  const { save } = show()
  await userEvent.type(screen.getByLabelText('Name'), '   ')
  await save()
  const name = screen.getByLabelText('Name')
  expect(name.getAttribute('aria-invalid')).toBe('true')
  expect(document.getElementById(name.getAttribute('aria-describedby')!)?.textContent).toBe(
    'Enter a name',
  )
  expect(request).not.toHaveBeenCalled()
})

test("shows the server's message beside its field", async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json(
      { errors: [{ field: 'website', message: 'Check the website' }] },
      { status: 422 },
    ),
  )
  const { save, onClose } = show()
  await userEvent.type(screen.getByLabelText('Name'), 'Acme')
  await save()
  expect(await screen.findByText('Check the website')).toBeTruthy()
  expect(onClose).not.toHaveBeenCalled()
})

test('asks before closing with unsaved changes', async () => {
  const { onClose } = show()
  await userEvent.type(screen.getByLabelText('Name'), 'Acme')
  await userEvent.keyboard('{Escape}')
  expect(screen.getByRole('alertdialog', { name: 'Discard your changes?' })).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
  expect(onClose).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  await userEvent.click(screen.getByRole('button', { name: 'Discard' }))
  expect(onClose).toHaveBeenCalled()
})

test('closes without asking when nothing changed', async () => {
  const { onClose } = show()
  await userEvent.keyboard('{Escape}')
  expect(onClose).toHaveBeenCalled()
})
