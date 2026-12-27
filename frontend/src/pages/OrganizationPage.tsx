import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { DealList } from '@/components/DealList'
import { DeleteDialog } from '@/components/DeleteDialog'
import { ContactForm } from '@/components/forms/ContactForm'
import { DealForm } from '@/components/forms/DealForm'
import { OrganizationForm } from '@/components/forms/OrganizationForm'
import { StatusLabel } from '@/components/labels'
import { Details, RecordHeader, RecordRoute, Section } from '@/components/record'
import { Button } from '@/components/ui/button'
import { organizationDeletion } from '@/lib/deleteWording'
import { useOrganization, useOrganizations } from '@/lib/queries'
import type { OrganizationDetail } from '@/lib/types'

function View({ organization }: { organization: OrganizationDetail }) {
  const navigate = useNavigate()
  const all = useOrganizations()
  const [form, setForm] = useState<'edit' | 'contact' | 'deal' | null>(null)
  const [deleting, setDeleting] = useState(false)
  const close = () => setForm(null)
  const add = (what: 'contact' | 'deal') => (
    <Button variant="secondary" size="small" onClick={() => setForm(what)}>
      <Plus size={14} aria-hidden />
      Add {what}
    </Button>
  )

  return (
    <>
      <RecordHeader
        title={organization.name}
        onEdit={() => setForm('edit')}
        onDelete={() => setDeleting(true)}
      />
      <div className="grid gap-4">
        <Section title="Details">
          <Details
            items={[
              [
                'Website',
                organization.website && (
                  <a
                    href={organization.website}
                    target="_blank"
                    rel="noreferrer"
                    className="text-cerulean-ink hover:underline"
                  >
                    {organization.website}
                  </a>
                ),
              ],
              ['Industry', organization.industry],
              [
                'Notes',
                organization.notes && (
                  <span className="whitespace-pre-line">{organization.notes}</span>
                ),
              ],
            ]}
          />
        </Section>
        <div className="grid grid-cols-2 items-start gap-4">
          <Section title="Contacts" action={add('contact')}>
            {organization.contacts.length === 0 ? (
              <p className="text-quiet">No contacts yet</p>
            ) : (
              <ul>
                {organization.contacts.map((contact) => (
                  <li
                    key={contact.id}
                    className="border-hair grid gap-1 border-t py-2.5 first:border-t-0"
                  >
                    <span className="flex justify-between gap-3">
                      <Link
                        to={`/contacts/${contact.id}`}
                        className="font-semibold hover:underline"
                      >
                        {contact.name}
                      </Link>
                      <StatusLabel status={contact.status} />
                    </span>
                    <span className="text-quiet text-[13.5px]">
                      {[contact.job_title, contact.email].filter(Boolean).join(', ')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Section title="Deals" action={add('deal')}>
            <DealList deals={organization.deals} />
          </Section>
        </div>
      </div>

      {form === 'edit' && (
        <OrganizationForm
          organization={organization}
          industries={[...new Set((all.data ?? []).flatMap((o) => o.industry ?? []))].sort()}
          onClose={close}
        />
      )}
      {form === 'contact' && <ContactForm organizationId={organization.id} onClose={close} />}
      {form === 'deal' && <DealForm organizationId={organization.id} onClose={close} />}
      <DeleteDialog
        target={
          deleting
            ? {
                path: `/organizations/${organization.id}`,
                name: organization.name,
                kind: 'Organization',
                consequences: organizationDeletion(organization),
              }
            : null
        }
        onClose={() => setDeleting(false)}
        onDeleted={() => navigate('/organizations', { replace: true })}
      />
    </>
  )
}

export const OrganizationPage = () => (
  <RecordRoute what="organization" use={useOrganization}>
    {(organization) => <View organization={organization} />}
  </RecordRoute>
)
