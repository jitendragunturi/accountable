import { useContacts, useOrganizations } from '@/lib/queries'
import type { Stage } from '@/lib/stages'
import type { Contact, Deal, Organization } from '@/lib/types'
import { FormPanel } from '../FormPanel'
import {
  CloseDateField,
  MainContactField,
  NameField,
  OrganizationField,
  ProbabilityField,
  StageField,
  ValueField,
} from './DealFields'
import { useDealForm } from './useDealForm'
import { useCloseIfFailed } from './useFormLists'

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
      <DealPanel {...props} organizations={organizations.data} contacts={contacts.data} />
    )
  )
}

function DealPanel({
  stage = 'New',
  organizations,
  contacts,
  ...props
}: Props & { organizations: Organization[]; contacts: Contact[] }) {
  const { deal, onClose } = props
  const { form, panel, today, fillIn } = useDealForm({ ...props, stage, onDone: onClose })

  return (
    <FormPanel
      title={deal ? 'Edit deal' : 'Add deal'}
      submit={deal ? 'Save changes' : 'Add deal'}
      onClose={onClose}
      {...panel}
    >
      <NameField form={form} />
      <OrganizationField
        form={form}
        organizations={organizations}
        blank={deal?.organization_id === null ? 'None' : 'Choose one'}
      />
      <MainContactField form={form} contacts={contacts} />
      <StageField form={form} onChoose={fillIn} />
      <div className="grid grid-cols-2 gap-4">
        <ValueField form={form} />
        <ProbabilityField form={form} />
      </div>
      <CloseDateField form={form} today={today} />
    </FormPanel>
  )
}
