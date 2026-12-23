import { createColumnHelper } from '@tanstack/react-table'
import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { compareText, DataTable, tableFeatureSet } from '@/components/DataTable'
import { DeleteDialog } from '@/components/DeleteDialog'
import { DealForm } from '@/components/forms/DealForm'
import { Badge, StageLabel } from '@/components/labels'
import { RowActions } from '@/components/RowActions'
import { LoadError, Loading, PageHeader, Panel } from '@/components/states'
import { Button } from '@/components/ui/button'
import { dealDeletion } from '@/lib/deleteWording'
import { formatDate, isLate, money } from '@/lib/format'
import { useDeals } from '@/lib/queries'
import { STAGES } from '@/lib/stages'
import type { Deal } from '@/lib/types'

const column = createColumnHelper<typeof tableFeatureSet, Deal>()
const number = { className: 'text-right' }
const searchText = (d: Deal) => [d.name, d.organization_name, d.contact_name, d.stage]

function buildColumns(edit: (d: Deal) => void, remove: (d: Deal) => void) {
  return column.columns([
    column.accessor('name', {
      id: 'name',
      header: 'Name',
      sortFn: compareText,
      cell: ({ row }) => (
        <Link to={`/deals/${row.original.id}`} className="font-semibold hover:underline">
          {row.original.name}
        </Link>
      ),
    }),
    column.accessor((d) => d.organization_name ?? undefined, {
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
    column.accessor((d) => d.contact_name ?? undefined, {
      id: 'contact',
      header: 'Main contact',
      sortFn: compareText,
      sortUndefined: 'last',
      cell: ({ row }) =>
        row.original.contact_id && (
          <Link to={`/contacts/${row.original.contact_id}`} className="hover:underline">
            {row.original.contact_name}
          </Link>
        ),
    }),
    // Sorted by where the stage comes in the pipeline, not by its name
    column.accessor((d) => STAGES.indexOf(d.stage), {
      id: 'stage',
      header: 'Stage',
      sortDescFirst: false,
      cell: ({ row }) => <StageLabel stage={row.original.stage} />,
    }),
    column.accessor('value', {
      id: 'value',
      header: 'Value',
      sortDescFirst: false,
      meta: number,
      cell: (info) => <span className="num">{money(info.getValue())}</span>,
    }),
    column.accessor('probability', {
      id: 'probability',
      header: 'Probability',
      sortDescFirst: false,
      meta: number,
      cell: (info) => <span className="num">{info.getValue()}%</span>,
    }),
    column.accessor((d) => d.close_date ?? undefined, {
      id: 'close_date',
      header: 'Close date',
      sortFn: compareText,
      sortUndefined: 'last',
      sortDescFirst: false,
      cell: ({ row }) =>
        row.original.close_date && (
          <span className="flex items-center gap-2 whitespace-nowrap">
            <span className="num">{formatDate(row.original.close_date)}</span>
            {isLate(row.original) && <Badge>Late</Badge>}
          </span>
        ),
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

export function Deals() {
  const { data, isError, refetch } = useDeals()
  const [editing, setEditing] = useState<Deal | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Deal | null>(null)
  const columns = useMemo(() => buildColumns(setEditing, setDeleting), [])
  // The list arrives in board order; ties in a sort should come out by name
  const rows = useMemo(
    () => [...(data ?? [])].sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id),
    [data],
  )

  return (
    <>
      <PageHeader
        title="Deals"
        action={
          <Button onClick={() => setEditing('new')}>
            <Plus size={16} aria-hidden />
            Add deal
          </Button>
        }
      />
      {!data ? (
        <Panel>
          {isError ? <LoadError what="deals" onRetry={() => refetch()} /> : <Loading />}
        </Panel>
      ) : (
        <DataTable
          name="deals"
          rows={rows}
          columns={columns}
          searchText={searchText}
          initialSort={{ id: 'close_date', desc: false }}
          emptyAction={<p>Add your first one with the button above.</p>}
        />
      )}
      {editing && (
        <DealForm deal={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />
      )}
      <DeleteDialog
        target={
          deleting && {
            path: `/deals/${deleting.id}`,
            name: deleting.name,
            kind: 'Deal',
            consequences: dealDeletion(deleting),
          }
        }
        onClose={() => setDeleting(null)}
      />
    </>
  )
}
