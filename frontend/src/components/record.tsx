// The parts the three record pages share
import type { UseQueryResult } from '@tanstack/react-query'
import { Pencil, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useParams } from 'react-router'
import { ApiError } from '@/lib/api'
import { NotFound } from '@/pages/NotFound'
import { LoadError, Loading, PageHeader, Panel } from './states'
import { Button } from './ui/button'

/** Shows the page for the record in the address, once it has arrived */
export function RecordRoute<T>(props: {
  what: string
  use: (id: number) => UseQueryResult<T>
  children: (record: T) => ReactNode
}) {
  const id = Number(useParams().id)
  if (!Number.isSafeInteger(id) || id < 1) return <NotFound />
  return <Record key={id} id={id} {...props} />
}

function Record<T>({
  id,
  what,
  use,
  children,
}: {
  id: number
  what: string
  use: (id: number) => UseQueryResult<T>
  children: (record: T) => ReactNode
}) {
  const query = use(id)
  if (query.error instanceof ApiError && query.error.status === 404) return <NotFound />
  if (query.data) return children(query.data)
  return (
    <Panel>
      {query.isError ? (
        <LoadError what={`this ${what}`} onRetry={() => query.refetch()} />
      ) : (
        <Loading />
      )}
    </Panel>
  )
}

export function RecordHeader(props: { title: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <PageHeader
      title={props.title}
      action={
        <div className="flex gap-2">
          <Button variant="secondary" onClick={props.onEdit}>
            <Pencil size={15} aria-hidden />
            Edit
          </Button>
          <Button variant="danger" onClick={props.onDelete}>
            <Trash2 size={15} aria-hidden />
            Delete
          </Button>
        </div>
      }
    />
  )
}

export function Section(props: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={props.title} className="shadow-panel rounded-2xl bg-white p-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{props.title}</h2>
        {props.action}
      </div>
      {props.children}
    </section>
  )
}

export function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[120px_minmax(0,1fr)] gap-x-4 gap-y-3">
      {items.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-quiet text-sm">{label}</dt>
          <dd className="break-words">{value || <span className="text-quiet">None</span>}</dd>
        </div>
      ))}
    </dl>
  )
}
