import { createColumnHelper } from '@tanstack/react-table'
import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { compareText, DataTable, tableFeatureSet } from '@/components/DataTable'
import { DeleteDialog } from '@/components/DeleteDialog'
import { OrganizationForm } from '@/components/forms/OrganizationForm'
import { RowActions } from '@/components/RowActions'
import { LoadError, Loading, PageHeader, Panel } from '@/components/states'
import { Button } from '@/components/ui/button'
import { organizationDeletion } from '@/lib/deleteWording'
import { money } from '@/lib/format'
import { useOrganizations } from '@/lib/queries'
import type { Organization } from '@/lib/types'

const column = createColumnHelper<typeof tableFeatureSet, Organization>()
const number = { className: 'text-right' }
const searchText = (o: Organization) => [o.name, o.website, o.industry]

function buildColumns(edit: (o: Organization) => void, remove: (o: Organization) => void) {
  return column.columns([
    column.accessor('name', {
      id: 'name',
      header: 'Name',
      sortFn: compareText,
      cell: ({ row }) => (
        <Link to={`/organizations/${row.original.id}`} className="font-semibold hover:underline">
          {row.original.name}
        </Link>
      ),
    }),
    column.accessor((o) => o.website ?? undefined, {
      id: 'website',
      header: 'Website',
      sortFn: compareText,
      sortUndefined: 'last',
      cell: ({ row }) =>
        row.original.website && (
          <a
            href={row.original.website}
            target="_blank"
            rel="noreferrer"
            className="text-cerulean-ink hover:underline"
          >
            {row.original.website.replace(/^https?:\/\//, '')}
          </a>
        ),
    }),
    column.accessor((o) => o.industry ?? undefined, {
      id: 'industry',
      header: 'Industry',
      sortFn: compareText,
      sortUndefined: 'last',
    }),
    column.accessor('contact_count', {
      id: 'contacts',
      header: 'Contacts',
      sortDescFirst: false,
      meta: number,
      cell: (info) => <span className="num">{info.getValue()}</span>,
    }),
    column.accessor('open_deal_count', {
      id: 'open_deals',
      header: 'Open deals',
      sortDescFirst: false,
      meta: number,
      cell: (info) => <span className="num">{info.getValue()}</span>,
    }),
    column.accessor('open_value', {
      id: 'open_value',
      header: 'Open value',
      sortDescFirst: false,
      meta: number,
      cell: (info) => <span className="num">{money(info.getValue())}</span>,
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

export function Organizations() {
  const { data, isError, refetch } = useOrganizations()
  // `'new'` is the add form; a record is its edit form
  const [editing, setEditing] = useState<Organization | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Organization | null>(null)
  const columns = useMemo(() => buildColumns(setEditing, setDeleting), [])

  const industries = [...new Set((data ?? []).flatMap((o) => o.industry ?? []))].sort()
  const add = (
    <Button onClick={() => setEditing('new')}>
      <Plus size={16} aria-hidden />
      Add organization
    </Button>
  )

  return (
    <>
      <PageHeader title="Organizations" action={add} />
      {!data ? (
        <Panel>
          {isError ? <LoadError what="organizations" onRetry={() => refetch()} /> : <Loading />}
        </Panel>
      ) : (
        <DataTable
          name="organizations"
          rows={data}
          columns={columns}
          searchText={searchText}
          initialSort={{ id: 'name', desc: false }}
          emptyAction={<p>Add your first one with the button above.</p>}
        />
      )}
      {editing && (
        <OrganizationForm
          organization={editing === 'new' ? undefined : editing}
          industries={industries}
          onClose={() => setEditing(null)}
        />
      )}
      <DeleteDialog
        target={
          deleting && {
            path: `/organizations/${deleting.id}`,
            name: deleting.name,
            kind: 'Organization',
            consequences: organizationDeletion(deleting),
          }
        }
        onClose={() => setDeleting(null)}
      />
    </>
  )
}
