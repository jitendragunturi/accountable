// Shared by tests: draws part of the app against a pretend API
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { Toaster } from 'sonner'
import { vi } from 'vitest'

export type Sent = { method: string; path: string; body: unknown }

/** A reply with an error status, such as `failure(422, [{ field: 'name', message: 'Enter a name' }])` */
export const failure = (status: number, errors: { field: string; message: string }[] = []) =>
  new Failure(status, errors)

class Failure {
  status: number
  errors: { field: string; message: string }[]

  constructor(status: number, errors: { field: string; message: string }[]) {
    this.status = status
    this.errors = errors
  }
}

/**
 * Stands in for the server. Replies are keyed by method and path, as in `'GET /deals'`.
 * A function is asked each time, so a reply can change. Returns every request made.
 */
export function fakeApi(replies: Record<string, unknown>): Sent[] {
  const sent: Sent[] = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET'
    const path = url.replace(/^\/api/, '')
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined
    sent.push({ method, path, body })
    const key = `${method} ${path}`
    if (!(key in replies)) return Response.json({}, { status: 404 })
    const found = replies[key]
    const reply = typeof found === 'function' ? await found(body) : found
    if (reply instanceof Failure) {
      return Response.json({ errors: reply.errors }, { status: reply.status })
    }
    if (reply === undefined) return new Response(null, { status: 204 })
    return Response.json(reply)
  })
  return sent
}

/** Draws `element` at `path`. Any other address shows its own name, so navigation can be seen. */
export function renderAt(element: ReactElement, address: { path?: string; at?: string } = {}) {
  const { path = '/', at = path } = address
  const router = createMemoryRouter(
    [
      { path, element },
      { path: '*', element: <p>Another page</p> },
    ],
    { initialEntries: [at] },
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const view = render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>,
  )
  return { ...view, router, client, user: userEvent.setup() }
}
