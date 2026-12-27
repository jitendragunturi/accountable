import { useRef, useState } from 'react'
import { chooseStage, startingFields, type StageFields } from '@/lib/dealForm'
import { localDate } from '@/lib/format'
import { dealSchema, dollarDigits, type DealValues } from '@/lib/schemas'
import type { Stage } from '@/lib/stages'
import type { Deal } from '@/lib/types'
import { useRecordForm } from './useRecordForm'

type Options = {
  /** Left out when adding */
  deal?: Deal
  stage: Stage
  organizationId?: number
  contactId?: number
  onDone: () => void
}

function startingValues(
  { deal, organizationId, contactId }: Options,
  start: StageFields,
): DealValues {
  return {
    name: deal?.name ?? '',
    organization_id: String((deal ? deal.organization_id : organizationId) ?? ''),
    contact_id: String((deal ? deal.contact_id : contactId) ?? ''),
    stage: start.stage,
    value: deal ? String(deal.value) : '',
    probability: start.probability,
    close_date: start.close_date,
  }
}

const dealBody = (values: DealValues) => ({
  ...values,
  organization_id: values.organization_id ? Number(values.organization_id) : null,
  contact_id: values.contact_id ? Number(values.contact_id) : null,
  value: Number(dollarDigits(values.value)),
  probability: Number(values.probability),
  close_date: values.close_date || null,
})

export function useDealForm(options: Options) {
  const { deal } = options
  const [today] = useState(localDate)
  const [start] = useState(() => startingFields(deal, options.stage, today))
  const previousStage = useRef(start.stage)
  const openDate = useRef(start.openDate)
  const { form, panel } = useRecordForm<DealValues>({
    // A deal whose organization was deleted can be edited without choosing a new one
    schema: dealSchema(!deal || deal.organization_id !== null),
    values: startingValues(options, start),
    toBody: dealBody,
    collection: '/deals',
    id: deal?.id,
    saved: deal ? 'Deal saved' : 'Deal added',
    onDone: options.onDone,
  })

  /** Fills in what goes with the chosen stage */
  function fillIn(next: Stage) {
    const current = {
      stage: previousStage.current,
      probability: form.getValues('probability'),
      close_date: form.getValues('close_date'),
      openDate: openDate.current,
    }
    const filled = chooseStage(current, next, deal, today)
    previousStage.current = next
    openDate.current = filled.openDate
    form.setValue('probability', filled.probability, { shouldDirty: true })
    form.setValue('close_date', filled.close_date, { shouldDirty: true })
  }

  return { form, panel, today, fillIn }
}
