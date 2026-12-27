import { useOrganizations } from '@/lib/queries'
import { contactSchema, type ContactValues } from '@/lib/schemas'
import type { Contact, Organization } from '@/lib/types'
import { FormPanel } from '../FormPanel'
import { Field, Input, NativeSelect } from '../ui/field'
import { useCloseIfFailed } from './useFormLists'
import { useRecordForm } from './useRecordForm'

type Props = {
  /** Left out when adding */
  contact?: Contact
  /** Filled in when adding from an organization's page */
  organizationId?: number
  onClose: () => void
}

export function ContactForm(props: Props) {
  // A select can only show its value once its options have arrived
  const organizations = useOrganizations()
  useCloseIfFailed(organizations.isError && !organizations.data, props.onClose)
  return organizations.data && <ContactFields {...props} organizations={organizations.data} />
}

function startingValues(contact?: Contact, organizationId?: number): ContactValues {
  return {
    name: contact?.name ?? '',
    email: contact?.email ?? '',
    phone: contact?.phone ?? '',
    job_title: contact?.job_title ?? '',
    organization_id: String((contact ? contact.organization_id : organizationId) ?? ''),
    status: contact?.status ?? 'Lead',
  }
}

function ContactFields({
  contact,
  organizationId,
  organizations,
  onClose,
}: Props & { organizations: Organization[] }) {
  const { form, panel } = useRecordForm<ContactValues>({
    schema: contactSchema,
    values: startingValues(contact, organizationId),
    toBody: (values) => ({
      ...values,
      organization_id: values.organization_id ? Number(values.organization_id) : null,
    }),
    collection: '/contacts',
    id: contact?.id,
    saved: contact ? 'Contact saved' : 'Contact added',
    onDone: onClose,
  })
  const { errors } = form.formState

  return (
    <FormPanel
      title={contact ? 'Edit contact' : 'Add contact'}
      submit={contact ? 'Save changes' : 'Add contact'}
      onClose={onClose}
      {...panel}
    >
      <Field label="Name" error={errors.name?.message}>
        {(control) => <Input {...control} {...form.register('name')} />}
      </Field>
      <Field label="Email" error={errors.email?.message}>
        {(control) => <Input {...control} type="email" {...form.register('email')} />}
      </Field>
      <Field label="Phone" error={errors.phone?.message}>
        {(control) => <Input {...control} type="tel" {...form.register('phone')} />}
      </Field>
      <Field label="Job title" error={errors.job_title?.message}>
        {(control) => <Input {...control} {...form.register('job_title')} />}
      </Field>
      <Field label="Organization" error={errors.organization_id?.message}>
        {(control) => (
          <NativeSelect {...control} {...form.register('organization_id')}>
            <option value="">None</option>
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.name}
              </option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <Field label="Status" error={errors.status?.message}>
        {(control) => (
          <NativeSelect {...control} {...form.register('status')}>
            <option>Lead</option>
            <option>Qualified</option>
            <option>Customer</option>
          </NativeSelect>
        )}
      </Field>
    </FormPanel>
  )
}
