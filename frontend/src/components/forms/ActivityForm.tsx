import { useState } from 'react'
import { localDateTime } from '@/lib/format'
import { activitySchema, type ActivityValues } from '@/lib/schemas'
import type { ActivityEntry } from '@/lib/types'
import { FormPanel } from '../FormPanel'
import { Button } from '../ui/button'
import {
  DescriptionField,
  DoneCheckbox,
  FollowUpDateField,
  TypeField,
  WhenField,
} from './ActivityFields'
import { useRecordForm } from './useRecordForm'

type Props = {
  /** Left out when logging a new one */
  activity?: ActivityEntry
  /** Where a new activity goes */
  link?: { contact_id: number } | { deal_id: number }
  onDone: () => void
}

function startingValues(activity: ActivityEntry | undefined, startedAt: string): ActivityValues {
  return {
    type: activity?.type ?? 'Note',
    description: activity?.description ?? '',
    happened_at: startedAt,
    follow_up_date: activity?.follow_up_date ?? '',
    done: activity?.done ?? false,
  }
}

function useActivityForm({ activity, link, onDone }: Props) {
  const [startedAt] = useState(() => localDateTime(activity ? new Date(activity.at) : new Date()))
  return useRecordForm<ActivityValues>({
    schema: activitySchema,
    values: startingValues(activity, startedAt),
    toBody: ({ happened_at, follow_up_date, ...values }) => ({
      ...values,
      ...link,
      // Left alone, a new activity happened now and an old one when it did before
      ...(happened_at !== startedAt && { happened_at: new Date(happened_at).toISOString() }),
      follow_up_date: follow_up_date || null,
    }),
    collection: '/activities',
    id: activity?.id,
    saved: activity ? 'Activity saved' : 'Activity logged',
    onDone,
  })
}

/** Logging sits at the top of a timeline; editing opens in the side panel. */
export function ActivityForm(props: Props) {
  const { form, panel } = useActivityForm(props)

  if (props.activity) {
    return (
      <FormPanel title="Edit activity" submit="Save changes" onClose={props.onDone} {...panel}>
        <TypeField form={form} />
        <DescriptionField form={form} />
        <WhenField form={form} />
        <FollowUpDateField form={form} />
        <DoneCheckbox form={form} />
      </FormPanel>
    )
  }

  return (
    <form noValidate onSubmit={panel.onSubmit} aria-label="Log an activity" className="grid gap-3">
      <DescriptionField form={form} />
      <div className="grid grid-cols-[120px_1fr_1fr] items-start gap-3">
        <TypeField form={form} />
        <WhenField form={form} />
        <FollowUpDateField form={form} />
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={panel.busy}>
          Log activity
        </Button>
      </div>
    </form>
  )
}
