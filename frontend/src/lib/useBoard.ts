import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useCallback, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { api } from './api'
import { moveDeal } from './board'
import { createBoardSaver } from './boardSaver'
import { localDate } from './format'
import { useDeals } from './queries'
import type { Stage } from './stages'

// One queue for the whole app, so leaving the page doesn't disturb saves on their way
const savers = new WeakMap<QueryClient, ReturnType<typeof createBoardSaver>>()

function saverFor(client: QueryClient) {
  let saver = savers.get(client)
  if (!saver) {
    saver = createBoardSaver(
      client,
      ({ dealId, stage, beforeId }) =>
        api(`/deals/${dealId}/move`, 'POST', { stage, before_id: beforeId }),
      () => toast.error("Couldn't save that move, so the card is back where it was"),
    )
    savers.set(client, saver)
  }
  return saver
}

export function useBoard() {
  const query = useDeals()
  const saver = saverFor(useQueryClient())
  const dropped = useSyncExternalStore(saver.subscribe, saver.get)
  const deals = dropped ?? query.data

  const move = useCallback(
    (dealId: number, stage: Stage, index: number) => {
      if (!deals) return
      const result = moveDeal(deals, dealId, stage, index, localDate())
      if (result) void saver.move({ dealId, stage, beforeId: result.beforeId, after: result.deals })
    },
    [deals, saver],
  )

  return { deals, move, isError: query.isError, refetch: query.refetch }
}
