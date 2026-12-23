// What the deal form fills in when a stage is chosen, so it can be seen and changed before saving
import { isOpen, USUAL_PROBABILITY, type Stage } from './stages'
import type { Deal } from './types'

export type StageFields = {
  stage: Stage
  probability: string
  close_date: string
  /** The expected date to bring back if a won or lost choice is undone */
  openDate: string
}

export function startingFields(deal: Deal | undefined, stage: Stage, today: string): StageFields {
  if (deal) {
    return {
      stage: deal.stage,
      probability: String(deal.probability),
      close_date: deal.close_date ?? '',
      openDate: (isOpen(deal.stage) ? deal.close_date : deal.expected_close_date) ?? '',
    }
  }
  return {
    stage,
    probability: String(USUAL_PROBABILITY[stage]),
    close_date: isOpen(stage) ? '' : today,
    openDate: '',
  }
}

export function chooseStage(
  current: StageFields,
  stage: Stage,
  deal: Deal | undefined,
  today: string,
): StageFields {
  const openDate = isOpen(current.stage) ? current.close_date : current.openDate
  // Going back to the deal's own stage brings back what it had
  const original = deal && deal.stage === stage ? startingFields(deal, stage, today) : null
  const probability = original?.probability ?? String(USUAL_PROBABILITY[stage])

  if (!isOpen(stage)) {
    return { stage, probability, close_date: original?.close_date ?? today, openDate }
  }
  const close_date = isOpen(current.stage) ? current.close_date : openDate
  return { stage, probability, close_date, openDate }
}
