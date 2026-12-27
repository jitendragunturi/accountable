import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd'
import { Plus } from 'lucide-react'
import { memo, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { DealForm } from '@/components/forms/DealForm'
import { Badge } from '@/components/labels'
import { LoadError, Loading, PageHeader, Panel } from '@/components/states'
import { Button } from '@/components/ui/button'
import { columnsOf, openTotals, totals } from '@/lib/board'
import { cn } from '@/lib/cn'
import { formatDate, isLate, money } from '@/lib/format'
import { isOpen, STAGE_BLOCK, STAGES, type Stage } from '@/lib/stages'
import type { Deal } from '@/lib/types'
import { useBoard } from '@/lib/useBoard'

/** Everything a card says */
const SHOWN = ['value', 'name', 'organization_name', 'close_date', 'probability', 'stage'] as const

// Moving one card shifts many others along, without changing what they say
const CardBody = memo(
  function CardBody({ deal }: { deal: Deal }) {
    return (
      <>
        <div className="flex min-h-5 items-center justify-between gap-2">
          <span className="num text-lg leading-none font-semibold tracking-[-0.05em]">
            {money(deal.value)}
          </span>
          {isLate(deal) && <Badge>Late</Badge>}
        </div>
        <h3 className="mt-[9px] leading-tight font-semibold break-words">{deal.name}</h3>
        <p className="text-quiet text-[13px] leading-[22px]">
          {deal.organization_name ?? 'No organization'}
        </p>
        <div className="num text-quiet mt-[9px] flex justify-between gap-2 text-xs leading-[1.45]">
          <span>{deal.close_date ? formatDate(deal.close_date) : 'No date'}</span>
          <span>{deal.probability}%</span>
        </div>
      </>
    )
  },
  (before, after) => SHOWN.every((field) => before.deal[field] === after.deal[field]),
)

const Card = memo(function Card({ deal, index }: { deal: Deal; index: number }) {
  const navigate = useNavigate()
  const open = () => navigate(`/deals/${deal.id}`)

  return (
    <Draggable draggableId={String(deal.id)} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          // The library sets these too. Written out, it's plain that a card is a control
          role="button"
          tabIndex={0}
          onClick={open}
          onKeyDown={(event) => {
            // Space picks a card up; Enter opens it, unless it's being carried
            if (event.key === 'Enter' && !event.defaultPrevented && !snapshot.isDragging) open()
          }}
          className={cn(
            'shadow-panel hover:shadow-lift mb-[9px] cursor-grab rounded-[13px] bg-white px-3.5 py-[13px]',
            snapshot.isDragging && 'shadow-lift cursor-grabbing',
          )}
        >
          <CardBody deal={deal} />
        </div>
      )}
    </Draggable>
  )
})

const Column = memo(function Column(props: {
  stage: Stage
  deals: Deal[]
  onAdd: (stage: Stage) => void
}) {
  const { stage, deals } = props
  const { count, value, expected } = totals(deals)

  return (
    <section aria-label={stage} className="flex min-h-0 flex-col">
      <header
        className={cn(
          'relative min-h-26 rounded-[14px] px-3 pt-[13px] pb-3 min-[1400px]:px-3.5',
          // The heading's text is small, so Negotiation takes the darker blue
          stage === 'Negotiation' ? 'bg-cerulean-ink text-white' : STAGE_BLOCK[stage],
        )}
      >
        {/* One line even at 1280 wide, so the columns' cards stay level */}
        <h2 className="text-[14.5px] leading-[26px] font-[650] tracking-[-0.02em] whitespace-nowrap min-[1440px]:text-lg">
          {stage}{' '}
          <span className="num text-xs font-medium min-[1440px]:ml-[5px] min-[1440px]:text-[15px]">
            {count}
          </span>
        </h2>
        <button
          type="button"
          aria-label={`Add deal in ${stage}`}
          title="Add deal"
          onClick={() => props.onAdd(stage)}
          className="text-ink absolute top-2.5 right-2 grid size-7 place-items-center rounded-[9px] bg-white min-[1400px]:top-[11px] min-[1400px]:right-2.5 min-[1400px]:size-7.5"
        >
          <Plus size={17} aria-hidden />
        </button>
        <p className="num mt-[5px] text-[18.7px] font-bold">{money(value)}</p>
        {isOpen(stage) && (
          <p className="mt-0.5 text-xs font-medium whitespace-nowrap min-[1400px]:text-sm">
            <span className="num min-[1400px]:text-[13.5px]">{money(expected)}</span> expected
          </p>
        )}
      </header>
      <Droppable droppableId={stage}>
        {(provided) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className="min-h-0 flex-1 overflow-y-auto pt-2.5 pb-3.5 [scrollbar-width:thin]"
          >
            {deals.map((deal, index) => (
              <Card key={deal.id} deal={deal} index={index} />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </section>
  )
})

function Total({ value, label }: { value: string | number; label: string }) {
  return (
    <p className="flex items-baseline gap-3">
      <b className="num text-[25px] font-semibold tracking-[-0.05em]">{value}</b>
      <span className="text-mist text-sm">{label}</span>
    </p>
  )
}

export function Pipeline() {
  const { deals, move, isError, refetch } = useBoard()
  // The stage whose "Add deal" form is open
  const [adding, setAdding] = useState<Stage | null>(null)

  // A column whose cards haven't changed keeps the same list, so it isn't drawn again
  const [kept] = useState(() => new Map<Stage, Deal[]>())
  const columns = useMemo(() => {
    const next = columnsOf(deals ?? [])
    for (const stage of STAGES) {
      const before = kept.get(stage)
      const same =
        before?.length === next[stage].length && before.every((deal, i) => deal === next[stage][i])
      if (same) next[stage] = before
      else kept.set(stage, next[stage])
    }
    return next
  }, [deals, kept])
  const open = openTotals(deals ?? [])

  function drop({ draggableId, destination }: DropResult) {
    if (destination) {
      move(Number(draggableId), destination.droppableId as Stage, destination.index)
    }
  }

  return (
    <div className="-mb-8 flex h-[calc(100vh-24px)] flex-col">
      <PageHeader
        title="Pipeline"
        action={<Button onClick={() => setAdding('New')}>Add deal</Button>}
      />
      {!deals ? (
        <Panel>
          {isError ? <LoadError what="the pipeline" onRetry={() => refetch()} /> : <Loading />}
        </Panel>
      ) : (
        <>
          <div
            role="group"
            aria-label="Open deals"
            className="bg-ink mb-3.5 flex flex-wrap items-center gap-x-12 gap-y-1 rounded-2xl px-6 py-[15px] text-white"
          >
            <Total value={money(open.value)} label="open value" />
            <Total value={money(open.expected)} label="expected revenue" />
            <Total value={open.count} label={open.count === 1 ? 'open deal' : 'open deals'} />
          </div>
          {deals.length === 0 && (
            <p className="text-quiet mb-3">No deals yet. Add one with any "+" button below.</p>
          )}
          <DragDropContext onDragEnd={drop}>
            <div className="grid min-h-0 flex-1 grid-cols-6 gap-2 min-[1400px]:gap-3">
              {STAGES.map((stage) => (
                <Column key={stage} stage={stage} deals={columns[stage]} onAdd={setAdding} />
              ))}
            </div>
          </DragDropContext>
        </>
      )}
      {adding && <DealForm stage={adding} onClose={() => setAdding(null)} />}
    </div>
  )
}
