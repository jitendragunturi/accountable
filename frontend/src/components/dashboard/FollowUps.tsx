import { Check } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { cn } from '@/lib/cn'
import { followUpState, formatDate } from '@/lib/format'
import { useChange } from '@/lib/queries'
import type { FollowUp } from '@/lib/types'
import { Badge } from '../labels'

export function FollowUps({ items }: { items: FollowUp[] }) {
  const change = useChange()

  async function setDone(item: FollowUp, done: boolean) {
    try {
      await change.mutateAsync({ path: `/activities/${item.id}`, method: 'PATCH', body: { done } })
    } catch {
      toast.error("Couldn't save. Try again")
      return
    }
    if (done) {
      toast(`Marked done: ${item.description}`, {
        duration: 10_000,
        action: { label: 'Undo', onClick: () => void setDone(item, false) },
      })
    }
  }

  if (!items.length) {
    return <p className="text-quiet mt-3">No follow-ups. Add a date when you log an activity.</p>
  }

  return (
    <ul className="-mx-2.5 mt-3 grid max-h-[620px] content-start gap-1 overflow-y-auto">
      {items.map((item) => {
        const state = followUpState(item.follow_up_date)
        const to = item.deal_id ? `/deals/${item.deal_id}` : `/contacts/${item.contact_id}`
        return (
          <li
            key={item.id}
            className={cn(
              'grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-3 rounded-[10px] px-2.5 py-2',
              state === 'overdue' && 'bg-alert-pale',
            )}
          >
            <button
              type="button"
              title="Mark done"
              aria-label={`Mark done: ${item.description}`}
              onClick={() => setDone(item, true)}
              className="border-field hover:bg-green group grid size-[22px] place-items-center rounded-[7px] border-[1.5px] bg-white"
            >
              <Check size={14} aria-hidden className="opacity-0 group-hover:opacity-100" />
            </button>
            <span>
              <Link
                to={to}
                className="block leading-[1.3] font-semibold break-words hover:underline"
              >
                {item.description}
              </Link>
              <span className="text-quiet text-[13.5px]">
                {[item.contact_name, item.deal_name].filter(Boolean).join(', ')}
              </span>
            </span>
            <span className="grid justify-items-end gap-1 text-[12.5px]">
              {state === 'overdue' && <Badge>Overdue</Badge>}
              {state === 'today' && <strong className="text-[13px]">Today</strong>}
              <span className="num whitespace-nowrap">{formatDate(item.follow_up_date)}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
