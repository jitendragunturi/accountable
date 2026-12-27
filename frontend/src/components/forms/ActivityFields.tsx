import { useWatch, type UseFormReturn } from 'react-hook-form'
import type { ActivityValues } from '@/lib/schemas'
import { Field, Input, NativeSelect, Textarea } from '../ui/field'

type Props = { form: UseFormReturn<ActivityValues> }

export const TypeField = ({ form }: Props) => (
  <Field label="Type" error={form.formState.errors.type?.message}>
    {(control) => (
      <NativeSelect {...control} {...form.register('type')}>
        <option>Note</option>
        <option>Call</option>
        <option>Email</option>
      </NativeSelect>
    )}
  </Field>
)

export const DescriptionField = ({ form }: Props) => (
  <Field label="Description" error={form.formState.errors.description?.message}>
    {(control) => <Textarea {...control} className="min-h-16" {...form.register('description')} />}
  </Field>
)

export const WhenField = ({ form }: Props) => (
  <Field label="When" error={form.formState.errors.happened_at?.message}>
    {(control) => (
      <Input {...control} type="datetime-local" className="num" {...form.register('happened_at')} />
    )}
  </Field>
)

export const FollowUpDateField = ({ form }: Props) => (
  <Field label="Follow-up date" error={form.formState.errors.follow_up_date?.message}>
    {(control) => (
      <Input {...control} type="date" className="num" {...form.register('follow_up_date')} />
    )}
  </Field>
)

/** Only offered when there is a follow-up to have done */
export function DoneCheckbox({ form }: Props) {
  const followUp = useWatch({ control: form.control, name: 'follow_up_date' })
  return (
    followUp && (
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="accent-green-ink size-4" {...form.register('done')} />
        Done
      </label>
    )
  )
}
