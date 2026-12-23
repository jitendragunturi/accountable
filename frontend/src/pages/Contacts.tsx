import { createColumnHelper } from '@tanstack/react-table'
import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { compareText, DataTable, tableFeatureSet } from '@/components/DataTable'
import { DeleteDialog } from '@/components/DeleteDialog'
import { ContactForm } from '@/components/forms/ContactForm'
import { StatusLabel } from '@/components/labels'
import { RowActions } from '@/components/RowActions'
import { LoadError, Loading, PageHeader, Panel } from '@/components/states'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { contactDeletion } from '@/lib/deleteWording'
import { useContacts } from '@/lib/queries'
import type { Contact, Status } from '@/lib/types'

const STATUSES: Status[] = ['Lead', 'Qualified', 'Customer']

const column = createColumnHelper<typeof tableFeatureSet, Contact>()
const searchText = (c: Contact) => [
  c.name,
  c.job_title,
  c.organization_name,
  c.email,
  c.phone,
  c.status,
]

/** A column of optional text, with blanks sorted last */
const text = (id: string, header: string, value: (c: Contact) => string | null) =>
  column.accessor((c) => value(c) ?? undefined, {
    id,
    header,
    sortFn: compareText,
    sortUndefined: 'last',
  })

function buildColumns(edit: (c: Contact) => void, remove: (c: Contact) => void) {
  return column.columns([
    column.accessor('name', {
      id: 'name',
      header: 'Name',
      sortFn: compareText,
      cell: ({ row }) => (
        <Link to={`/contacts/${row.original.id}`} className="font-semibold hover:underline">
          {row.original.name}
        </Link>
      ),
    }),
    text('job_title', 'Job title', (c) => c.job_title),
    column.accessor((c) => c.organization_name ?? undefined, {
      id: 'organization',
      header: 'Organization',
      sortFn: compareText,
      sortUndefined: 'last',
      cell: ({ row }) =>
        row.original.organization_id && (
          <Link to={`/organizations/${row.original.organization_id}`} className="hover:underline">
            {row.original.organization_name}
          </Link>
        ),
    }),
    text('email', 'Email', (c) => c.email),
    text('phone', 'Phone', (c) => c.phone),
    column.accessor((c) => STATUSES.indexOf(c.status), {
      id: 'status',
      header: 'Status',
      sortDescFirst: false,
      cell: ({ row }) => <StatusLabel status={row.original.status} />,
    }),
    column.display({
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <RowActions
          name={row.original.name}
          onEdit={() => edit(row.original)}
          onDelete={() => remove(row.original)}
        />
      ),
    }),
  ])
}

function StatusFilter({ contacts, chosen }: { contacts: Contact[]; chosen: Status | null }) {
  const [, setParams] = useSearchParams()

  function choose(status: Status | null) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (status) next.set('status', status)
        else next.delete('status')
        next.delete('page')
        return next
      },
      { replace: true },
    )
  }

  return (
    <div role="group" aria-label="Status" className="shadow-panel flex gap-1 rounded-xl bg-white p-1">
      {[null, ...STATUSES].map((status) => (
        <button
          key={status ?? 'All'}
          type="button"
          aria-pressed={chosen === status}
          onClick={() => choose(status)}
          className={cn(
            'rounded-lg px-3 py-1.5 text-sm font-semibold',
            chosen === status ? 'bg-ink text-white' : 'text-quiet hover:bg-page',
          )}
        >
          {status ?? 'All'}{' '}
          <span className="num font-normal">
            {status ? contacts.filter((c) => c.status === status).length : contacts.length}
          </span>
        </button>
      ))}
    </div>
  )
}

export function Contacts() {
  const { data, isError, refetch } = useContacts()
  const [params] = useSearchParams()
  const [editing, setEditing] = useState<Contact | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Contact | null>(null)
  const columns = useMemo(() => buildColumns(setEditing, setDeleting), [])

  const chosen = STATUSES.find((status) => status === params.get('status')) ?? null
  const rows = useMemo(
    () => (data ?? []).filter((c) => !chosen || c.status === chosen),
    [data, chosen],
  )

  return (
    <>
      <PageHeader
        title="Contacts"
        action={
          <Button onClick={() => setEditing('new')}>
            <Plus size={16} aria-hidden />
            Add contact
          </Button>
        }
      />
      {!data ? (
        <Panel>
          {isError ? <LoadError what="contacts" onRetry={() => refetch()} /> : <Loading />}
        </Panel>
      ) : (
        <DataTable
          name="contacts"
          rows={rows}
          total={data.length}
          columns={columns}
          searchText={searchText}
          initialSort={{ id: 'name', desc: false }}
          filters={<StatusFilter contacts={data} chosen={chosen} />}
          filterKeys={['status']}
          emptyAction={<p>Add your first one with the button above.</p>}
        />
      )}
      {editing && (
        <ContactForm
          contact={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      <DeleteDialog
        target={
          deleting && {
            path: `/contacts/${deleting.id}`,
            name: deleting.name,
            kind: 'Contact',
            consequences: contactDeletion(deleting),
          }
        }
        onClose={() => setDeleting(null)}
      />
    </>
  )
}
