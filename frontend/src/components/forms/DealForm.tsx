import { useRef, useState } from 'react'
import { Controller, useWatch } from 'react-hook-form'
import { chooseStage, startingFields } from '@/lib/dealForm'
import { localDate } from '@/lib/format'
import { useContacts, useOrganizations } from '@/lib/queries'
import { dealSchema, dollarDigits, type DealValues } from '@/lib/schemas'
import { isOpen, STAGES, type Stage } from '@/lib/stages'
import type { Contact, Deal, Organization } from '@/lib/types'
import { FormPanel } from '../FormPanel'
import { Field, Input, NativeSelect } from '../ui/field'
import { useCloseIfFailed } from './useFormLists'
import { useRecordForm } from './useRecordForm'

type Props = {
  /** Left out when adding */
  deal?: Deal
  /** Filled in when adding from a pipeline column or a record's page */
  stage?: Stage
  organizationId?: number
  contactId?: number
  onClose: () => void
}

export function DealForm(props: Props) {
  const organizations = useOrganizations()
  const contacts = useContacts()
  useCloseIfFailed(
    (organizations.isError && !organizations.data) || (contacts.isError && !contacts.data),
    props.onClose,
  )
  return (
    organizations.data &&
    contacts.data && (
      <DealFields {...props} organizations={organizations.data} contacts={contacts.data} />
    )
  )
}

function DealFields({
  deal,
  stage = 'New',
  organizationId,
  contactId,
  organizations,
  contacts,
  onClose,
}: Props & { organizations: Organization[]; contacts: Contact[] }) {
  const [today] = useState(localDate)
  const [start] = useState(() => startingFields(deal, stage, today))
  const openDate = useRef(start.openDate)
  const { form, panel } = useRecordForm<DealValues>({
    // A deal whose organization was deleted can be edited without choosing a new one
    schema: dealSchema(!deal || deal.organization_id !== null),
    values: {
      name: deal?.name ?? '',
      organization_id: String((deal ? deal.organization_id : organizationId) ?? ''),
      contact_id: String((deal ? deal.contact_id : contactId) ?? ''),
      stage: start.stage,
      value: deal ? String(deal.value) : '',
      probability: start.probability,
      close_date: start.close_date,
    },
    toBody: (values) => ({
      ...values,
      organization_id: values.organization_id ? Number(values.organization_id) : null,
      contact_id: values.contact_id ? Number(values.contact_id) : null,
      value: Number(dollarDigits(values.value)),
      probability: Number(values.probability),
      close_date: values.close_date || null,
    }),
    collection: '/deals',
    id: deal?.id,
    saved: deal ? 'Deal saved' : 'Deal added',
    onDone: onClose,
  })
  const { errors } = form.formState
  const [chosenStage, chosenOrganization] = useWatch({
    control: form.control,
    name: ['stage', 'organization_id'],
  })
  const previousStage = useRef(start.stage)

  function fillIn(next: Stage) {
    const filled = chooseStage(
      {
        stage: previousStage.current,
        probability: form.getValues('probability'),
        close_date: form.getValues('close_date'),
        openDate: openDate.current,
      },
      next,
      deal,
      today,
    )
    previousStage.current = next
    openDate.current = filled.openDate
    form.setValue('probability', filled.probability, { shouldDirty: true })
    form.setValue('close_date', filled.close_date, { shouldDirty: true })
  }

  // The chosen organization's own people come first
  const own = contacts.filter((c) => String(c.organization_id) === chosenOrganization)
  const others = contacts.filter((c) => String(c.organization_id) !== chosenOrganization)
  const options = (list: Contact[]) =>
    list.map((contact) => (
      <option key={contact.id} value={contact.id}>
        {contact.name}
      </option>
    ))
  const closed = !isOpen(chosenStage)

  return (
    <FormPanel
      title={deal ? 'Edit deal' : 'Add deal'}
      submit={deal ? 'Save changes' : 'Add deal'}
      onClose={onClose}
      {...panel}
    >
      <Field label="Name" error={errors.name?.message}>
        {(control) => <Input {...control} {...form.register('name')} />}
      </Field>
      <Field label="Organization" error={errors.organization_id?.message}>
        {(control) => (
          <NativeSelect {...control} {...form.register('organization_id')}>
            <option value="">{deal?.organization_id === null ? 'None' : 'Choose one'}</option>
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.name}
              </option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <Field label="Main contact" error={errors.contact_id?.message}>
        {(control) => (
          <Controller
            control={form.control}
            name="contact_id"
            render={({ field }) => (
              <NativeSelect {...control} {...field}>
                <option value="">None</option>
                {own.length > 0 ? (
                  <>
                    <optgroup label="At this organization">{options(own)}</optgroup>
                    <optgroup label="Everyone else">{options(others)}</optgroup>
                  </>
                ) : (
                  options(others)
                )}
              </NativeSelect>
            )}
          />
        )}
      </Field>
      <Field label="Stage" error={errors.stage?.message}>
        {(control) => (
          <NativeSelect
            {...control}
            {...form.register('stage', { onChange: (event) => fillIn(event.target.value) })}
          >
            {STAGES.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Value in dollars" error={errors.value?.message}>
          {(control) => (
            <Input {...control} inputMode="numeric" className="num" {...form.register('value')} />
          )}
        </Field>
        <Field
          label="Probability %"
          error={errors.probability?.message}
          hint={closed ? `Fixed for ${chosenStage} deals` : undefined}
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
      </div>
      <Field label="Close date" error={errors.close_date?.message}>
        {(control) => (
          <Input
            {...control}
            type="date"
            className="num"
            max={closed ? today : undefined}
            {...form.register('close_date')}
          />
        )}
      </Field>
    </FormPanel>
  )
}
