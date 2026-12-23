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

const tick = (fill: string) => ({ fill, fontSize: 12, fontFamily: 'var(--font-mono)' })

const tooltip = {
  contentStyle: {
    background: 'var(--color-ink)',
    border: '1px solid var(--color-mist)',
    borderRadius: 8,
    color: '#fff',
    fontSize: 13,
  },
  itemStyle: { color: '#fff' },
  labelStyle: { color: 'var(--color-mist)' },
}

/** What a chart shows, for screen readers */
const Summary = ({ title, lines }: { title: string; lines: string[] }) => (
  <ul className="sr-only" aria-label={title}>
    {lines.map((line) => (
      <li key={line}>{line}</li>
    ))}
  </ul>
)

/** Round steps from zero to just above the largest figure */
export function axisTicks(largest: number): number[] {
  const rough = Math.max(largest, 1000) / 3
  const size = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].find((times) => times * size >= rough)! * size
  const count = Math.max(1, Math.ceil(largest / step))
  return Array.from({ length: count + 1 }, (_, i) => i * step)
}

/** On the Midnight panel */
export function RevenueChart({ months }: { months: Dashboard['months'] }) {
  // The same list until the figures change, so the chart doesn't animate again for nothing
  const data = useMemo(() => months.map((m) => ({ ...m, label: monthLabel(m.month) })), [months])
  const last = data.length - 1
  const ticks = axisTicks(Math.max(...data.map((m) => m.revenue)))

  return (
    <>
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={data} margin={{ top: 28, right: 44, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#1d4f60" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={tick('#cdd8db')}
            tickMargin={8}
            padding={{ left: 24, right: 8 }}
            interval={0}
          />
          <YAxis
            ticks={ticks}
            domain={[0, ticks[ticks.length - 1]]}
            tickFormatter={shortMoney}
            tickLine={false}
            axisLine={false}
            tick={tick('#cdd8db')}
            width={56}
          />
          <Tooltip
            {...tooltip}
            cursor={{ stroke: '#cdd8db' }}
            formatter={(value) => [money(Number(value)), 'Revenue won']}
          />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="var(--color-green)"
            strokeWidth={3}
            fill="var(--color-green)"
            fillOpacity={0.16}
            // Only this month is marked and labelled
            dot={({ cx, cy, index }) =>
              index === last ? (
                <g key={index}>
                  <circle cx={cx} cy={cy} r={6} fill="var(--color-green)" stroke="#fff" strokeWidth={2} />
                  <text x={cx} y={Number(cy) - 14} textAnchor="middle" fill="#fff" className="num text-xs font-semibold">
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

  return (
    <>
      <ResponsiveContainer width="100%" height={190}>
        <BarChart data={data} margin={{ top: 20, right: 0, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-hair)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={tick('#4a6a76')} interval={0} />
          <YAxis tickLine={false} axisLine={false} tick={tick('#4a6a76')} width={32} allowDecimals={false} />
          <Tooltip
            {...tooltip}
            cursor={{ fill: 'var(--color-page)' }}
            formatter={(value) => [value, 'Deals won']}
          />
          <Bar dataKey="count" fill="var(--color-cerulean)" radius={[4, 4, 0, 0]} maxBarSize={28}>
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
    <div className="mt-4 grid grid-cols-[96px_minmax(0,1fr)_112px] gap-3">
      <ul>
        {funnel.map((level) => (
          <li key={level.stage} className="flex items-center font-semibold" style={{ height: ROW }}>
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
            title={`${level.count} ${level.count === 1 ? 'deal' : 'deals'} reached ${level.stage}`}
          >
            {money(level.value)}
          </li>
        ))}
      </ul>
    </div>
  )
}
