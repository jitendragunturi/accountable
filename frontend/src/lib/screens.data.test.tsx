import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { failure, fakeApi } from '../testing'
import { api, ApiError } from './api'
import { createBoardSaver } from './boardSaver'
import { useChange, useDeal, useDeals } from './queries'
import { useBoard } from './useBoard'

afterEach(() => vi.unstubAllGlobals())

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })

function hook<T>(use: () => T, client = newClient()) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(use, { wrapper })
}

describe('talking to the server', () => {
  test('sends a body as JSON under /api', async () => {
    const fetch = vi.fn(async () => Response.json({ id: 1 }))
    vi.stubGlobal('fetch', fetch)
    await expect(api('/deals', 'POST', { name: 'Roof' })).resolves.toEqual({ id: 1 })
    expect(fetch).toHaveBeenCalledWith('/api/deals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"name":"Roof"}',
    })
  })

  test('gives nothing back for an empty reply', async () => {
    fakeApi({ 'DELETE /deals/1': undefined })
    await expect(api('/deals/1', 'DELETE')).resolves.toBeUndefined()
  })

  test("carries the server's own words when a rule is broken", async () => {
    const problems = [{ field: 'name', message: 'Enter a name' }]
    fakeApi({ 'POST /deals': failure(422, problems) })
    await expect(api('/deals', 'POST', {})).rejects.toMatchObject({
      status: 422,
      problems,
      message: 'Enter a name',
    })
  })

  test('gives the status when the reply says nothing useful', async () => {
    vi.stubGlobal('fetch', async () => new Response('Bad gateway', { status: 502 }))
    const error = await api('/deals').catch((thrown: unknown) => thrown)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ message: 'The request failed (502)', problems: [] })
  })
})

describe('reloading after a change', () => {
  const replies = {
    'GET /deals': [],
    'GET /deals/1': { id: 1 },
    'DELETE /deals/1': undefined,
  }

  async function watching(extra: Record<string, unknown> = {}) {
    const sent = fakeApi({ ...replies, ...extra })
    const view = hook(() => ({ one: useDeal(1), all: useDeals(), change: useChange() }))
    await waitFor(() => expect(view.result.current.one.isSuccess).toBe(true))
    await waitFor(() => expect(view.result.current.all.isSuccess).toBe(true))
    sent.length = 0
    return { ...view, sent }
  }

  const remove = { path: '/deals/1', method: 'DELETE' } as const
  const reloaded = (sent: { method: string; path: string }[]) =>
    sent.filter((request) => request.method === 'GET').map((request) => request.path)

  test('does not ask again for what was just deleted', async () => {
    const { result, sent } = await watching()
    await act(() => result.current.change.mutateAsync(remove))
    expect(reloaded(sent)).toEqual(['/deals'])
  })

  test('asks for everything again when the delete failed', async () => {
    const { result, sent } = await watching({ 'DELETE /deals/1': failure(500) })
    await act(() => result.current.change.mutateAsync(remove).catch(() => {}))
    expect(reloaded(sent).sort()).toEqual(['/deals', '/deals/1'])
  })
})

describe('saving card moves', () => {
  const move = (dealId: number) => ({ dealId, stage: 'New' as const, beforeId: null, after: [] })

  test('reloads once, after the last of the moves', async () => {
    const load = vi.fn(async () => [])
    const client = newClient()
    hook(() => useQuery({ queryKey: ['dashboard'], queryFn: load }), client)
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1))
    const saver = createBoardSaver(client, async () => {}, vi.fn())
    saver.move(move(1))
    await act(() => saver.move(move(2)))
    expect(load).toHaveBeenCalledTimes(2)
  })

  test('keeps showing a card dropped while the board is still reloading', async () => {
    let finishReload = () => {}
    const load = vi
      .fn<() => Promise<never[]>>()
      .mockResolvedValueOnce([])
      .mockImplementation(() => new Promise((resolve) => (finishReload = () => resolve([]))))
    const client = newClient()
    hook(() => useQuery({ queryKey: ['dashboard'], queryFn: load }), client)
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1))
    const send = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockImplementation(() => new Promise(() => {}))
    const saver = createBoardSaver(client, send, vi.fn())
    const first = saver.move(move(1))
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2))
    const second = move(2)
    saver.move(second)
    finishReload()
    await first
    expect(saver.get()).toBe(second.after)
  })

  test('saves moves made after a failed one', async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error('no')).mockResolvedValue(undefined)
    const saver = createBoardSaver(newClient(), send, vi.fn())
    await saver.move(move(1))
    await saver.move(move(2))
    expect(send).toHaveBeenLastCalledWith(move(2))
  })

  test('stops telling a listener that has left', async () => {
    const listener = vi.fn()
    const saver = createBoardSaver(newClient(), async () => {}, vi.fn())
    saver.subscribe(listener)()
    await saver.move(move(1))
    expect(listener).not.toHaveBeenCalled()
  })

  test('a move before the deals have arrived sends nothing', () => {
    const sent = fakeApi({ 'GET /deals': () => new Promise(() => {}) })
    const { result } = hook(() => useBoard())
    act(() => result.current.move(1, 'Won', 0))
    expect(sent.map((request) => request.method)).toEqual(['GET'])
  })
})
