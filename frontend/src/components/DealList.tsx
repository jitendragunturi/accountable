import { Link } from 'react-router'
import { formatDate, isLate, money } from '@/lib/format'
import type { Deal } from '@/lib/types'
import { Badge, StageLabel } from './labels'

export function DealList({ deals }: { deals: Deal[] }) {
  if (!deals.length) return <p className="text-quiet">No deals yet</p>
  return (
    <ul>
      {deals.map((deal) => (
        <li key={deal.id} className="border-hair grid gap-1 border-t py-2.5 first:border-t-0">
          <span className="flex justify-between gap-3">
            <Link to={`/deals/${deal.id}`} className="font-semibold hover:underline">
              {deal.name}
            </Link>
            <span className="num">{money(deal.value)}</span>
          </span>
          <span className="text-quiet flex justify-between gap-3 text-[13.5px]">
            <StageLabel stage={deal.stage} />
            {deal.close_date && (
              <span className="flex items-center gap-2">
                {isLate(deal) && <Badge>Late</Badge>}
                <span className="num">{formatDate(deal.close_date)}</span>
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}
