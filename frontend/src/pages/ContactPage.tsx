import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { DealList } from '@/components/DealList'
import { DeleteDialog } from '@/components/DeleteDialog'
import { ContactForm } from '@/components/forms/ContactForm'
import { StatusLabel } from '@/components/labels'
import { Details, RecordHeader, RecordRoute, Section } from '@/components/record'
import { Timeline } from '@/components/Timeline'
import { contactDeletion } from '@/lib/deleteWording'
import { useContact } from '@/lib/queries'
import type { ContactDetail } from '@/lib/types'

function View({ contact }: { contact: ContactDetail }) {
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)

  return (
    <>
      <RecordHeader
        title={contact.name}
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting(true)}
      />
      <div className="grid grid-cols-[minmax(340px,2fr)_3fr] items-start gap-4">
        <div className="grid gap-4">
          <Section title="Details">
            <Details
              items={[
                ['Status', <StatusLabel status={contact.status} />],
                [
                  'Organization',
                  contact.organization_id && (
                    <Link
                      to={`/organizations/${contact.organization_id}`}
                      className="text-cerulean-ink hover:underline"
                    >
                      {contact.organization_name}
                    </Link>
                  ),
                ],
                ['Job title', contact.job_title],
                [
                  'Email',
                  contact.email && (
                    <a
                      href={`mailto:${contact.email}`}
                      className="text-cerulean-ink hover:underline"
                    >
                      {contact.email}
                    </a>
                  ),
                ],
                ['Phone', contact.phone && <span className="num">{contact.phone}</span>],
              ]}
            />
          </Section>
          <Section title="Deals">
            <DealList deals={contact.deals} />
          </Section>
        </div>
        <Timeline kind="contacts" id={contact.id} />
      </div>

      {editing && <ContactForm contact={contact} onClose={() => setEditing(false)} />}
      <DeleteDialog
        target={
          deleting
            ? {
                path: `/contacts/${contact.id}`,
                name: contact.name,
                kind: 'Contact',
                consequences: contactDeletion(contact),
              }
            : null
        }
        onClose={() => setDeleting(false)}
        onDeleted={() => navigate('/contacts', { replace: true })}
      />
    </>
  )
}

export const ContactPage = () => (
  <RecordRoute what="contact" use={useContact}>
    {(contact) => <View contact={contact} />}
  </RecordRoute>
)
