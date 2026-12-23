import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { DeleteDialog } from '@/components/DeleteDialog'
import { DealForm } from '@/components/forms/DealForm'
import { Badge } from '@/components/labels'
import { Details, RecordHeader, RecordRoute, Section } from '@/components/record'
import { Timeline } from '@/components/Timeline'
import { NativeSelect } from '@/components/ui/field'
import { cn } from '@/lib/cn'
import { dealDeletion } from '@/lib/deleteWording'
import { formatDate, isLate, money } from '@/lib/format'
import { useChange, useDeal } from '@/lib/queries'
import { STAGE_DOT, STAGES } from '@/lib/stages'
import type { Deal } from '@/lib/types'

function View({ deal }: { deal: Deal }) {
  const navigate = useNavigate()
  const change = useChange()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const link = (to: string, label: string | null) => (
    <Link to={to} className="text-cerulean-ink hover:underline">
      {label}
    </Link>
  )

  function moveTo(stage: string) {
    change.mutate(
      { path: `/deals/${deal.id}`, method: 'PATCH', body: { stage } },
      {
        onSuccess: () => toast(`Moved to ${stage}`),
        onError: (error) => toast.error(error.message),
      },
    )
  }

  return (
    <>
      <RecordHeader
        title={deal.name}
        onEdit={() => setEditing(true)}
        onDelete={() => setDeleting(true)}
      />
      <div className="grid grid-cols-[minmax(340px,2fr)_3fr] items-start gap-4">
        <Section title="Details">
          <Details
            items={[
              [
                'Stage',
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className={cn('size-2.5 shrink-0 rounded-full', STAGE_DOT[deal.stage])}
                  />
                  <NativeSelect
                    aria-label="Stage"
                    className="h-9"
                    value={deal.stage}
                    disabled={change.isPending}
                    onChange={(event) => moveTo(event.target.value)}
                  >
                    {STAGES.map((stage) => (
                      <option key={stage}>{stage}</option>
                    ))}
                  </NativeSelect>
                </span>,
              ],
              ['Value', <span className="num">{money(deal.value)}</span>],
              ['Probability', <span className="num">{deal.probability}%</span>],
              [
                'Close date',
                deal.close_date && (
                  <span className="flex items-center gap-2">
                    <span className="num">{formatDate(deal.close_date)}</span>
                    {isLate(deal) && <Badge>Late</Badge>}
                  </span>
                ),
              ],
              [
                'Organization',
                deal.organization_id &&
                  link(`/organizations/${deal.organization_id}`, deal.organization_name),
              ],
              [
                'Main contact',
                deal.contact_id && link(`/contacts/${deal.contact_id}`, deal.contact_name),
              ],
            ]}
          />
        </Section>
        <Timeline kind="deals" id={deal.id} />
      </div>

      {editing && <DealForm deal={deal} onClose={() => setEditing(false)} />}
      <DeleteDialog
        target={
          deleting
            ? {
                path: `/deals/${deal.id}`,
                name: deal.name,
                kind: 'Deal',
                consequences: dealDeletion(deal),
              }
            : null
        }
        onClose={() => setDeleting(false)}
        onDeleted={() => navigate('/deals', { replace: true })}
      />
    </>
  )
}

export const DealPage = () => (
  <RecordRoute what="deal" use={useDeal}>
    {(deal) => <View deal={deal} />}
  </RecordRoute>
)
