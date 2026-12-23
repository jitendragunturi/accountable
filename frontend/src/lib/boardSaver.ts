// Saves card moves one at a time. Until they're saved, the board shows where the cards were dropped.
import type { QueryClient } from '@tanstack/react-query'
import type { Stage } from './stages'
import type { Deal } from './types'

export type Move = { dealId: number; stage: Stage; beforeId: number | null; after: Deal[] }

export function createBoardSaver(
  client: QueryClient,
  send: (move: Move) => Promise<unknown>,
  onFail: () => void,
) {
  let shown: Deal[] | null = null
  let chain = Promise.resolve()
  let waiting = 0
  let round = 0
  const listeners = new Set<() => void>()

  function show(deals: Deal[] | null) {
    shown = deals
    listeners.forEach((listener) => listener())
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    /** The board as dropped, or null when what was loaded is up to date */
    get: () => shown,
    move(move: Move) {
      const mine = round
      waiting += 1
      // A reload still on its way would show the card where it was
      void client.cancelQueries({ queryKey: ['deals'], exact: true })
      show(move.after)
      chain = chain.then(async () => {
        try {
          // Moves made on top of one that failed are dropped with it
          if (mine !== round) return
          await send(move)
          client.setQueryData(['deals'], move.after)
        } catch {
          round += 1
          show(null)
          onFail()
        } finally {
          waiting -= 1
          if (waiting === 0) {
            await client.invalidateQueries()
            if (waiting === 0) show(null)
          }
        }
      })
      return chain
    },
  }
}
