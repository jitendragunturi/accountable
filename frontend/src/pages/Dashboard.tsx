import { Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { DealsWonChart, FunnelFigure, RevenueChart } from '@/components/dashboard/charts'
import { FollowUps } from '@/components/dashboard/FollowUps'
import { DealForm } from '@/components/forms/DealForm'
import { LoadError, Loading, PageHeader, Panel } from '@/components/states'
import { EntryIcon } from '@/components/Timeline'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { formatMoment, money } from '@/lib/format'
import { useDashboard } from '@/lib/queries'
import { STAGE_BLOCK } from '@/lib/stages'
import type { Dashboard as Figures } from '@/lib/types'

const WON_DEALS = '/deals?q=Won&sort=close_date&dir=desc'

const Deals = ({ count }: { count: number }) => (
  <>
    <span className="num">{count}</span> {count === 1 ? 'deal' : 'deals'}
  </>
)

function Figure(props: { to: string; label: string; value: ReactNode; note: ReactNode }) {
  return (
    <Link to={props.to} className="group grid grid-cols-[1fr_auto] items-baseline text-sm">
      <span className="text-mist group-hover:underline">{props.label}</span>
      <b className="num text-[21px] font-semibold tracking-[-0.04em]">{props.value}</b>
      <small className="col-span-2 text-[13px] text-[#a9bdc4]">{props.note}</small>
    </Link>
  )
}

function Headline({ data }: { data: Figures }) {
  return (
    <section
      aria-label="This month"
      className="bg-ink grid grid-cols-[250px_minmax(0,1fr)] gap-7 rounded-[20px] px-[30px] pt-7 pb-[18px] text-white min-[1400px]:grid-cols-[290px_minmax(0,1fr)]"
    >
      <div>
        <Link to={WON_DEALS} className="group block">
          <span className="text-mist block text-sm group-hover:underline">Revenue won this month</span>
          <span className="num mt-2.5 mb-2 block text-[40px] leading-none font-semibold tracking-[-0.07em] min-[1400px]:text-[50px]">
            {money(data.this_month.revenue)}
          </span>
          <span className="text-mist text-sm">
            <span className="num">{money(data.last_month.revenue)}</span> last month
          </span>
        </Link>
        <div className="mt-7 grid gap-[18px]">
          <Figure
            to={WON_DEALS}
            label="Deals won this month"
            value={data.this_month.count}
            note={
              <>
                <span className="num">{data.last_month.count}</span> last month
              </>
            }
          />
          <Figure
            to="/pipeline"
            label="Open pipeline"
            value={money(data.open.value)}
            note={<Deals count={data.open.count} />}
          />
          <Figure
            to="/pipeline"
            label="Expected revenue"
            value={money(data.open.expected)}
            note="Value times probability"
          />
        </div>
      </div>
      <div className="min-w-0">
        <h2 className="text-mist pl-13 text-sm">Revenue won by month</h2>
        <RevenueChart months={data.months} />
      </div>
    </section>
  )
}

function OpenPipeline({ data }: { data: Figures }) {
  return (
    <section aria-label="Open pipeline">
      <div className="mt-6 flex items-baseline gap-3">
        <h2 className="text-lg font-bold">Open pipeline</h2>
        <p className="text-quiet text-sm">
          <span className="num">{money(data.open.value)}</span> in <Deals count={data.open.count} />
        </p>
      </div>
      <div className="my-4 grid grid-cols-4 gap-2.5">
        {data.pipeline.map((stage) => (
          <Link
            key={stage.stage}
            to="/pipeline"
            className={cn(
              'flex min-h-[150px] flex-col rounded-2xl px-5 pt-[18px] pb-4 transition-transform hover:-translate-y-0.5',
              STAGE_BLOCK[stage.stage],
            )}
          >
            <span className="flex justify-between text-[19px] font-bold">
              {stage.stage}
              <span className="num">{stage.count}</span>
            </span>
            <span className="num mt-auto text-[24px] leading-none font-semibold tracking-[-0.06em] min-[1400px]:text-[29px]">
              {money(stage.value)}
            </span>
            <span className="mt-2 text-[18.7px] font-bold tracking-[-0.02em]">
              <span className="num">{money(stage.expected)}</span> expected
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}

function Card(props: { title: string; sub?: string; className?: string; children: ReactNode }) {
  return (
    <section
      aria-label={props.title}
      className={cn('shadow-panel rounded-2xl bg-white px-6 py-[22px]', props.className)}
    >
      <h2 className="text-lg font-bold">{props.title}</h2>
      {props.sub && <p className="text-quiet text-sm">{props.sub}</p>}
      {props.children}
    </section>
  )
}

function Recent({ entries }: { entries: Figures['recent'] }) {
  if (!entries.length) return <p className="text-quiet mt-3">Nothing logged yet</p>
  return (
    <ul className="mt-2.5 columns-2 gap-11">
      {entries.map((entry) => (
        <li
          key={`${entry.kind}-${entry.id}`}
          className="flex break-inside-avoid items-center gap-3.5 py-1.5"
        >
          <EntryIcon entry={entry} />
          <div className="min-w-0 flex-1">
            <p className="truncate leading-tight font-medium" title={entry.description}>
              {entry.description}
            </p>
            <Link
              to={entry.deal_id ? `/deals/${entry.deal_id}` : `/contacts/${entry.contact_id}`}
              className="text-cerulean-ink text-[13.5px] hover:underline"
            >
              {entry.deal_id ? entry.deal_name : entry.contact_name}
            </Link>
          </div>
          <span className="num text-quiet text-xs whitespace-nowrap">{formatMoment(entry.at)}</span>
        </li>
      ))}
    </ul>
  )
}

export function Dashboard() {
  const { data, isError, refetch } = useDashboard()
  const [adding, setAdding] = useState(false)

  return (
    <>
      <PageHeader
        title="Dashboard"
        action={
          <Button onClick={() => setAdding(true)}>
            <Plus size={16} aria-hidden />
            Add deal
          </Button>
        }
      />
      {!data ? (
        <Panel>
          {isError ? <LoadError what="the dashboard" onRetry={() => refetch()} /> : <Loading />}
        </Panel>
      ) : (
        <>
          <Headline data={data} />
          <OpenPipeline data={data} />
          <div className="grid grid-cols-[1.08fr_1fr] gap-4">
            <Card title="Follow-ups">
              <FollowUps items={data.follow_ups} />
            </Card>
            <div className="grid grid-rows-[auto_1fr] gap-4">
              <Card title="Sales funnel" sub="Value of all deals that reached each stage">
                <FunnelFigure funnel={data.funnel} />
              </Card>
              <Card title="Deals won" sub="By month">
                <DealsWonChart months={data.months} />
              </Card>
            </div>
          </div>
          <Card title="Recent activity" className="mt-4">
            <Recent entries={data.recent} />
          </Card>
        </>
      )}
      {adding && <DealForm onClose={() => setAdding(false)} />}
    </>
  )
}
