import { ArrowRight, Mail, Pencil, Phone, StickyNote, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { cn } from '@/lib/cn'
import { activityDeletion } from '@/lib/deleteWording'
import { followUpState, formatDate, formatMoment } from '@/lib/format'
import { useChange, useTimeline } from '@/lib/queries'
import type { ActivityEntry, ActivityType, TimelineEntry } from '@/lib/types'
import { DeleteDialog } from './DeleteDialog'
import { ActivityForm } from './forms/ActivityForm'
import { Badge } from './labels'
import { Empty, LoadError, Loading } from './states'
import { Button } from './ui/button'

const ICONS: Record<ActivityType, typeof Phone> = { Note: StickyNote, Call: Phone, Email: Mail }

export function EntryIcon({ entry }: { entry: TimelineEntry }) {
  const Icon = entry.kind === 'activity' ? ICONS[entry.type] : ArrowRight
  const label = entry.kind === 'activity' ? entry.type : 'Stage change'
  return (
    <span
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-[11px]',
        entry.kind === 'activity' ? 'bg-page' : 'bg-green',
      )}
      title={label}
    >
      <Icon size={17} strokeWidth={1.8} aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  )
}

export function FollowUpNote({ date, done }: { date: string; done: boolean }) {
  const state = followUpState(date)
  return (
    <span className="flex items-center gap-2 text-[13px]">
      {!done && state === 'overdue' && <Badge>Overdue</Badge>}
      <span className={cn(done && 'text-quiet')}>
        {done ? 'Followed up, was due ' : state === 'today' ? 'Follow up today, ' : 'Follow up '}
        <span className="num">{formatDate(date)}</span>
      </span>
    </span>
  )
}

type Props = { kind: 'contacts' | 'deals'; id: number }

export function Timeline({ kind, id }: Props) {
  const { data, isError, refetch } = useTimeline(kind, id)
  const change = useChange()
  // A new number gives a fresh form, timed from now
  const [formNumber, setFormNumber] = useState(0)
  const [editing, setEditing] = useState<ActivityEntry | null>(null)
  const [deleting, setDeleting] = useState<ActivityEntry | null>(null)

  const setDone = (entry: ActivityEntry, done: boolean) =>
    change.mutate(
      { path: `/activities/${entry.id}`, method: 'PATCH', body: { done } },
      {
        onSuccess: () => toast(done ? 'Marked done' : 'Marked not done'),
        onError: () => toast.error("Couldn't save. Try again"),
      },
    )

  return (
    <section aria-label="Timeline" className="shadow-panel rounded-2xl bg-white p-6">
      <h2 className="panel-title mb-3">Timeline</h2>
      <ActivityForm
        key={formNumber}
        link={kind === 'contacts' ? { contact_id: id } : { deal_id: id }}
        onDone={() => setFormNumber((number) => number + 1)}
      />
      {!data ? (
        isError ? (
          <LoadError what="the timeline" onRetry={() => refetch()} />
        ) : (
          <Loading />
        )
      ) : data.length === 0 ? (
        <Empty title="Nothing logged yet">
          <p>Log a call, email or note above.</p>
        </Empty>
      ) : (
        <ul className="mt-4">
          {data.map((entry) => (
            <li
              key={`${entry.kind}-${entry.id}`}
              className="border-hair flex gap-3.5 border-t py-3"
            >
              <EntryIcon entry={entry} />
              <div className="min-w-0 flex-1">
                <p className="font-medium break-words whitespace-pre-line">{entry.description}</p>
                {/* On a contact's page, say which deal an entry came from */}
                {kind === 'contacts' && entry.deal_id && (
                  <Link
                    to={`/deals/${entry.deal_id}`}
                    className="text-cerulean-ink text-[13.5px] hover:underline"
                  >
                    {entry.deal_name}
                  </Link>
                )}
                {entry.kind === 'activity' && entry.follow_up_date && (
                  <div className="mt-1 flex items-center gap-3">
                    <FollowUpNote date={entry.follow_up_date} done={entry.done} />
                    <Button
                      variant="ghost"
                      size="small"
                      onClick={() => setDone(entry, !entry.done)}
                    >
                      {entry.done ? 'Mark not done' : 'Mark done'}
                    </Button>
                  </div>
                )}
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="num text-quiet text-xs whitespace-nowrap">
                  {formatMoment(entry.at)}
                </span>
                {entry.kind === 'activity' && (
                  <span className="flex">
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Edit"
                      aria-label={`Edit activity: ${entry.description}`}
                      onClick={() => setEditing(entry)}
                    >
                      <Pencil size={15} aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Delete"
                      aria-label={`Delete activity: ${entry.description}`}
                      onClick={() => setDeleting(entry)}
                    >
                      <Trash2 size={15} aria-hidden />
                    </Button>
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && <ActivityForm activity={editing} onDone={() => setEditing(null)} />}
      <DeleteDialog
        target={
          deleting && {
            path: `/activities/${deleting.id}`,
            name: `this ${deleting.type.toLowerCase()}`,
            kind: 'Activity',
            consequences: activityDeletion(),
          }
        }
        onClose={() => setDeleting(null)}
      />
    </section>
  )
}
