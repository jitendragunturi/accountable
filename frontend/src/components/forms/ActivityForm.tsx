import { useState } from 'react'
import { useWatch } from 'react-hook-form'
import { localDateTime } from '@/lib/format'
import { activitySchema, type ActivityValues } from '@/lib/schemas'
import type { ActivityEntry } from '@/lib/types'
import { FormPanel } from '../FormPanel'
import { Button } from '../ui/button'
import { Field, Input, NativeSelect, Textarea } from '../ui/field'
import { useRecordForm } from './useRecordForm'

type Props = {
  /** Left out when logging a new one */
  activity?: ActivityEntry
  /** Where a new activity goes */
  link?: { contact_id: number } | { deal_id: number }
  onDone: () => void
}

/** Logging sits at the top of a timeline; editing opens in the side panel. */
export function ActivityForm({ activity, link, onDone }: Props) {
  const [startedAt] = useState(() => localDateTime(activity ? new Date(activity.at) : new Date()))
  const { form, panel } = useRecordForm<ActivityValues>({
    schema: activitySchema,
    values: {
      type: activity?.type ?? 'Note',
      description: activity?.description ?? '',
      happened_at: startedAt,
      follow_up_date: activity?.follow_up_date ?? '',
      done: activity?.done ?? false,
    },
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
  const { errors } = form.formState
  const followUp = useWatch({ control: form.control, name: 'follow_up_date' })

  const type = (
    <Field label="Type" error={errors.type?.message}>
      {(control) => (
        <NativeSelect {...control} {...form.register('type')}>
          <option>Note</option>
          <option>Call</option>
          <option>Email</option>
        </NativeSelect>
      )}
    </Field>
  )
  const description = (
    <Field label="Description" error={errors.description?.message}>
      {(control) => (
        <Textarea {...control} className="min-h-16" {...form.register('description')} />
      )}
    </Field>
  )
  const when = (
    <Field label="When" error={errors.happened_at?.message}>
      {(control) => (
        <Input {...control} type="datetime-local" className="num" {...form.register('happened_at')} />
      )}
    </Field>
  )
  const followUpDate = (
    <Field label="Follow-up date" error={errors.follow_up_date?.message}>
      {(control) => (
        <Input {...control} type="date" className="num" {...form.register('follow_up_date')} />
      )}
    </Field>
  )

  if (activity) {
    return (
      <FormPanel title="Edit activity" submit="Save changes" onClose={onDone} {...panel}>
        {type}
        {description}
        {when}
        {followUpDate}
        {followUp && (
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className="accent-green-ink size-4" {...form.register('done')} />
            Done
          </label>
        )}
      </FormPanel>
    )
  }

  return (
    <form noValidate onSubmit={panel.onSubmit} aria-label="Log an activity" className="grid gap-3">
      {description}
      <div className="grid grid-cols-[120px_1fr_1fr] items-start gap-3">
        {type}
        {when}
        {followUpDate}
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={panel.busy}>
          Log activity
        </Button>
      </div>
    </form>
  )
}
