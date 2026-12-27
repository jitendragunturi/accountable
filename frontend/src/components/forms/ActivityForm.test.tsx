import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Toaster } from 'sonner'
import { afterEach, expect, test, vi } from 'vitest'
import { ActivityForm } from './ActivityForm'

afterEach(() => vi.unstubAllGlobals())

test("shows the server's message when the form has no field for it", async () => {
  const message = 'That deal no longer exists. Choose another'
  vi.stubGlobal('fetch', async () =>
    Response.json({ errors: [{ field: 'deal_id', message }] }, { status: 422 }),
  )
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ActivityForm link={{ deal_id: 1 }} onDone={() => {}} />
      <Toaster />
    </QueryClientProvider>,
  )
  await userEvent.type(screen.getByLabelText('Description'), 'Called them')
  await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
  expect(await screen.findByText(message)).toBeTruthy()
})
