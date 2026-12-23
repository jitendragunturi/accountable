// The board works out its own columns and totals, so they change the moment a card is dropped
import { isOpen, STAGES, USUAL_PROBABILITY, type Stage } from './stages'
import type { Deal } from './types'

export type Columns = Record<Stage, Deal[]>

const byPlace = (a: Deal, b: Deal) => a.position - b.position || a.id - b.id

export function columnsOf(deals: Deal[]): Columns {
  const columns = Object.fromEntries(STAGES.map((stage) => [stage, [] as Deal[]])) as Columns
  for (const deal of deals) columns[deal.stage].push(deal)
  for (const stage of STAGES) columns[stage].sort(byPlace)
  return columns
}

export function totals(deals: Deal[]) {
  let value = 0
  let weighted = 0
  for (const deal of deals) {
    value += deal.value
    weighted += deal.value * deal.probability
  }
  // Rounded once, after adding up, as the backend does
  return { count: deals.length, value, expected: Math.round(weighted / 100) }
}

export const openTotals = (deals: Deal[]) => totals(deals.filter((deal) => isOpen(deal.stage)))

/** The deal as the backend will have it after moving to `stage` */
export function atStage(deal: Deal, stage: Stage, today: string): Deal {
  if (deal.stage === stage) return deal
  return {
    ...deal,
    stage,
    probability: USUAL_PROBABILITY[stage],
    close_date: isOpen(stage) ? deal.expected_close_date : today,
  }
}

/**
 * Where a dropped card lands. `toIndex` counts the other cards in the column.
 * Returns the board afterwards and the card it now sits above, or null if nothing moved.
 */
export function moveDeal(
  deals: Deal[],
  dealId: number,
  toStage: Stage,
  toIndex: number,
  today: string,
): { deals: Deal[]; beforeId: number | null } | null {
  const moving = deals.find((deal) => deal.id === dealId)
  if (!moving) return null
  const columns = columnsOf(deals)
  const from = columns[moving.stage]
  if (toStage === moving.stage && from.indexOf(moving) === toIndex) return null

  const target = columns[toStage].filter((deal) => deal.id !== dealId)
  const beforeId = target[toIndex]?.id ?? null
  target.splice(toIndex, 0, atStage(moving, toStage, today))

  const changed = new Map<number, Deal>()
  const renumber = (column: Deal[]) =>
    column.forEach((deal, position) => {
      // Cards that stay put keep the same object, so they aren't drawn again
      changed.set(deal.id, deal.position === position ? deal : { ...deal, position })
    })
  renumber(target)
  if (toStage !== moving.stage) renumber(from.filter((deal) => deal.id !== dealId))

  return { deals: deals.map((deal) => changed.get(deal.id) ?? deal), beforeId }
}
