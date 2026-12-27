import { Controller, useWatch, type UseFormReturn } from 'react-hook-form'
import type { DealValues } from '@/lib/schemas'
import { isOpen, STAGES, type Stage } from '@/lib/stages'
import type { Contact, Organization } from '@/lib/types'
import { Field, Input, NativeSelect } from '../ui/field'

type Props = { form: UseFormReturn<DealValues> }

export const NameField = ({ form }: Props) => (
  <Field label="Name" error={form.formState.errors.name?.message}>
    {(control) => <Input {...control} {...form.register('name')} />}
  </Field>
)

export const OrganizationField = ({
  form,
  organizations,
  blank,
}: Props & { organizations: Organization[]; blank: string }) => (
  <Field label="Organization" error={form.formState.errors.organization_id?.message}>
    {(control) => (
      <NativeSelect {...control} {...form.register('organization_id')}>
        <option value="">{blank}</option>
        {organizations.map((organization) => (
          <option key={organization.id} value={organization.id}>
            {organization.name}
          </option>
        ))}
      </NativeSelect>
    )}
  </Field>
)

const contactOptions = (contacts: Contact[]) =>
  contacts.map((contact) => (
    <option key={contact.id} value={contact.id}>
      {contact.name}
    </option>
  ))

export function MainContactField({ form, contacts }: Props & { contacts: Contact[] }) {
  const organization = useWatch({ control: form.control, name: 'organization_id' })
  // The chosen organization's own people come first
  const own = contacts.filter((c) => String(c.organization_id) === organization)
  const others = contacts.filter((c) => String(c.organization_id) !== organization)

  return (
    <Field label="Main contact" error={form.formState.errors.contact_id?.message}>
      {(control) => (
        <Controller
          control={form.control}
          name="contact_id"
          render={({ field }) => (
            <NativeSelect {...control} {...field}>
              <option value="">None</option>
              {own.length > 0 ? (
                <>
                  <optgroup label="At this organization">{contactOptions(own)}</optgroup>
                  <optgroup label="Everyone else">{contactOptions(others)}</optgroup>
                </>
              ) : (
                contactOptions(others)
              )}
            </NativeSelect>
          )}
        />
      )}
    </Field>
  )
}

export const StageField = ({ form, onChoose }: Props & { onChoose: (stage: Stage) => void }) => (
  <Field label="Stage" error={form.formState.errors.stage?.message}>
    {(control) => (
      <NativeSelect
        {...control}
        {...form.register('stage', { onChange: (event) => onChoose(event.target.value) })}
      >
        {STAGES.map((stage) => (
          <option key={stage}>{stage}</option>
        ))}
      </NativeSelect>
    )}
  </Field>
)

export const ValueField = ({ form }: Props) => (
  <Field label="Value in dollars" error={form.formState.errors.value?.message}>
    {(control) => (
      <Input {...control} inputMode="numeric" className="num" {...form.register('value')} />
    )}
  </Field>
)

export function ProbabilityField({ form }: Props) {
  const stage = useWatch({ control: form.control, name: 'stage' })
  const closed = !isOpen(stage)
  return (
    <Field
      label="Probability %"
      error={form.formState.errors.probability?.message}
      hint={closed ? `Fixed for ${stage} deals` : undefined}
    >
      {(control) => (
        <Input
          {...control}
          inputMode="numeric"
          className="num read-only:bg-page"
          readOnly={closed}
          {...form.register('probability')}
        />
      )}
    </Field>
  )
}

export function CloseDateField({ form, today }: Props & { today: string }) {
  const stage = useWatch({ control: form.control, name: 'stage' })
  return (
    <Field label="Close date" error={form.formState.errors.close_date?.message}>
      {(control) => (
        <Input
          {...control}
          type="date"
          className="num"
          max={isOpen(stage) ? undefined : today}
          {...form.register('close_date')}
        />
      )}
    </Field>
  )
}
