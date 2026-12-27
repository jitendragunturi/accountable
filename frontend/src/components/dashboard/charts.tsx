import { useMemo } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Funnel,
  FunnelChart,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Link } from 'react-router'
import { money, shortMoney } from '@/lib/format'
import type { Dashboard } from '@/lib/types'

const monthName = new Intl.DateTimeFormat('en-US', { month: 'short' })

export function monthLabel(month: string, withYear = false) {
  const [year, number] = month.split('-').map(Number)
  const name = monthName.format(new Date(year, number - 1, 1))
  return withYear ? `${name} ${year}` : name
}

/** The year the months fall in, or their first and last when they span two */
export function periodOf(months: { month: string }[]) {
  const first = months[0].month
  const last = months[months.length - 1].month
  if (first.slice(0, 4) === last.slice(0, 4)) return last.slice(0, 4)
  return `${monthLabel(first, true)} to ${monthLabel(last, true)}`
}

const tick = (fill: string) => ({ fill, fontSize: 12, fontFamily: 'var(--font-mono)' })

const plural = (count: number) => `${count} ${count === 1 ? 'deal' : 'deals'}`

/** The one-line label that appears on hovering over a chart */
function Tip({ text, figure }: { text: string; figure?: string }) {
  return (
    <p className="bg-ink shadow-lift rounded-lg px-2.5 py-[7px] text-[13px] whitespace-nowrap text-white">
      {text} {figure && <b className="num font-semibold">{figure}</b>}
    </p>
  )
}

/** Names a month in full, saying so if it isn't over yet */
const monthSoFar = (month: string, current: boolean) =>
  `${monthLabel(month, true)}${current ? ' so far' : ''}`

/** What a chart shows, for screen readers */
const Summary = ({ title, lines }: { title: string; lines: string[] }) => (
  <ul className="sr-only" aria-label={title}>
    {lines.map((line) => (
      <li key={line}>{line}</li>
    ))}
  </ul>
)

/** Round steps from zero to just above the largest figure */
export function axisTicks(largest: number, parts = 3, smallest = 1000): number[] {
  const rough = Math.max(largest, smallest) / parts
  const size = 10 ** Math.floor(Math.log10(rough))
  // Whole numbers only, as there's no such thing as half a deal
  const step = Math.ceil([1, 2, 2.5, 5, 10].find((times) => times * size >= rough)! * size)
  const count = Math.max(1, Math.ceil(largest / step))
  return Array.from({ length: count + 1 }, (_, i) => i * step)
}

/** On the Midnight panel */
export function RevenueChart({ months }: { months: Dashboard['months'] }) {
  // The same list until the figures change, so the chart doesn't animate again for nothing
  const data = useMemo(
    () => months.map((m, index) => ({ ...m, index, label: monthLabel(m.month) })),
    [months],
  )
  const last = data.length - 1
  const ticks = axisTicks(Math.max(...data.map((m) => m.revenue)))

  return (
    <>
      <ResponsiveContainer width="100%" height={306}>
        <AreaChart data={data} margin={{ top: 26, right: 20, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#1d4f60" />
          {/* Half a month clear at each end, so that each month is centred in its own slot */}
          <XAxis
            type="number"
            dataKey="index"
            domain={[-0.5, last + 0.5]}
            ticks={data.map((m) => m.index)}
            tickFormatter={(index) => data[index].label}
            tickLine={false}
            axisLine={false}
            tick={tick('#cdd8db')}
            tickMargin={7}
            height={28}
            interval={0}
          />
          <YAxis
            ticks={ticks}
            domain={[0, ticks[ticks.length - 1]]}
            tickFormatter={shortMoney}
            tickLine={false}
            axisLine={false}
            tick={tick('#cdd8db')}
            tickMargin={4}
            width={52}
          />
          <Tooltip
            cursor={false}
            content={({ active, payload }) => {
              const month = payload?.[0]?.payload as (typeof data)[number] | undefined
              return (
                active &&
                month && (
                  <Tip
                    text={monthSoFar(month.month, month.index === last)}
                    figure={money(month.revenue)}
                  />
                )
              )
            }}
          />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="var(--color-green)"
            strokeWidth={3}
            fill="var(--color-green)"
            fillOpacity={0.16}
            activeDot={false}
            // Only this month is marked and labelled
            dot={({ cx, cy, index }) =>
              index === last ? (
                <g key={index}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={6}
                    fill="var(--color-green)"
                    stroke="var(--color-ink)"
                    strokeWidth={2}
                  />
                  <text
                    x={Number(cx) + 8}
                    y={Number(cy) - 14}
                    textAnchor="end"
                    fill="#fff"
                    className="num text-xs font-semibold"
                  >
                    {money(data[last].revenue)}
                  </text>
                </g>
              ) : (
                <g key={index} />
              )
            }
          />
        </AreaChart>
      </ResponsiveContainer>
      <Summary
        title="Revenue won by month"
        lines={months.map((m) => `${monthLabel(m.month, true)}: ${money(m.revenue)}`)}
      />
    </>
  )
}

export function DealsWonChart({ months }: { months: Dashboard['months'] }) {
  const data = useMemo(() => months.map((m) => ({ ...m, label: monthLabel(m.month) })), [months])

  const ticks = axisTicks(Math.max(...data.map((m) => m.count)), 2, 2)

  return (
    <>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data} margin={{ top: 26, right: 20, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-hair)" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={tick('#4a6a76')}
            tickMargin={6}
            height={28}
            interval={0}
          />
          <YAxis
            ticks={ticks}
            domain={[0, ticks[ticks.length - 1]]}
            tickLine={false}
            axisLine={false}
            tick={tick('#4a6a76')}
            tickMargin={4}
            width={28}
          />
          <Tooltip
            cursor={false}
            content={({ active, payload }) => {
              const month = payload?.[0]?.payload as (typeof data)[number] | undefined
              return (
                active &&
                month && (
                  <Tip
                    text={monthSoFar(month.month, month === data[data.length - 1])}
                    figure={plural(month.count)}
                  />
                )
              )
            }}
          />
          <Bar dataKey="count" fill="var(--color-cerulean)" radius={[4, 4, 0, 0]} maxBarSize={24}>
            <LabelList
              dataKey="count"
              position="top"
              formatter={(value) => (Number(value) ? String(value) : '')}
              fill="var(--color-ink)"
              className="num text-xs"
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <Summary
        title="Deals won by month"
        lines={months.map((m) => `${monthLabel(m.month, true)}: ${m.count}`)}
      />
    </>
  )
}

const FUNNEL_FILL = {
  New: 'var(--color-green)',
  Qualified: 'var(--color-marigold)',
  Proposal: 'var(--color-coral)',
  Negotiation: 'var(--color-cerulean)',
  Won: 'var(--color-green-ink)',
} as Record<string, string>

const ROW = 44

/** A true funnel: each slice is as wide at the top as its value, and narrows to the next one's */
export function FunnelFigure({ funnel }: { funnel: Dashboard['funnel'] }) {
  const data = useMemo(
    () => funnel.map((level) => ({ ...level, fill: FUNNEL_FILL[level.stage] })),
    [funnel],
  )

  return (
    <div className="mt-3.5 grid grid-cols-[104px_minmax(0,1fr)_102px] gap-3">
      <ul>
        {funnel.map((level) => (
          <li key={level.stage} className="flex items-center font-[550]" style={{ height: ROW }}>
            <Link to="/pipeline" className="hover:underline">
              {level.stage}
            </Link>
          </li>
        ))}
      </ul>
      <div aria-hidden>
        {funnel[0].value > 0 && (
          <ResponsiveContainer width="100%" height={ROW * funnel.length}>
            <FunnelChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
              <Funnel
                data={data}
                dataKey="value"
                nameKey="stage"
                lastShapeType="rectangle"
                stroke="#fff"
                strokeWidth={3}
              />
              <Tooltip
                content={({ active, payload }) => {
                  const level = payload?.[0]?.payload as (typeof data)[number] | undefined
                  return (
                    active &&
                    level && <Tip text={`${plural(level.count)} reached ${level.stage}`} />
                  )
                }}
              />
            </FunnelChart>
          </ResponsiveContainer>
        )}
      </div>
      <ul>
        {funnel.map((level) => (
          <li
            key={level.stage}
            className="num flex items-center justify-end text-sm font-medium"
            style={{ height: ROW }}
            title={`${plural(level.count)} reached ${level.stage}`}
          >
            {money(level.value)}
          </li>
        ))}
      </ul>
    </div>
  )
}
