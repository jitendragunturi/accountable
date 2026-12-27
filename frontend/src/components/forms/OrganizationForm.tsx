import { useId } from 'react'
import { organizationSchema, type OrganizationValues } from '@/lib/schemas'
import type { Organization } from '@/lib/types'
import { FormPanel } from '../FormPanel'
import { Field, Input, Textarea } from '../ui/field'
import { useRecordForm } from './useRecordForm'

type Props = {
  /** Left out when adding */
  organization?: Organization
  /** Industries already used, offered as suggestions */
  industries: string[]
  onClose: () => void
}

function startingValues(organization?: Organization): OrganizationValues {
  return {
    name: organization?.name ?? '',
    website: organization?.website ?? '',
    industry: organization?.industry ?? '',
    notes: organization?.notes ?? '',
  }
}

export function OrganizationForm({ organization, industries, onClose }: Props) {
  const listId = useId()
  const { form, panel } = useRecordForm<OrganizationValues>({
    schema: organizationSchema,
    values: startingValues(organization),
    collection: '/organizations',
    id: organization?.id,
    saved: organization ? 'Organization saved' : 'Organization added',
    onDone: onClose,
  })
  const { errors } = form.formState

  return (
    <FormPanel
      title={organization ? 'Edit organization' : 'Add organization'}
      submit={organization ? 'Save changes' : 'Add organization'}
      onClose={onClose}
      {...panel}
    >
      <Field label="Name" error={errors.name?.message}>
        {(control) => <Input {...control} {...form.register('name')} />}
      </Field>
      <Field label="Website" error={errors.website?.message}>
        {(control) => <Input {...control} {...form.register('website')} />}
      </Field>
      <Field label="Industry" error={errors.industry?.message}>
        {(control) => (
          <>
            <Input {...control} list={listId} autoComplete="off" {...form.register('industry')} />
            <datalist id={listId}>
              {industries.map((industry) => (
                <option key={industry} value={industry} />
              ))}
            </datalist>
          </>
        )}
      </Field>
      <Field label="Notes" error={errors.notes?.message}>
        {(control) => <Textarea {...control} {...form.register('notes')} />}
      </Field>
    </FormPanel>
  )
}
