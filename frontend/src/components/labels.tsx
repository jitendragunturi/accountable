import { cn } from '@/lib/cn'
import { STAGE_DOT, type Stage } from '@/lib/stages'
import type { Status } from '@/lib/types'

const STATUS_DOT: Record<Status, string> = {
  Lead: 'bg-marigold',
  Qualified: 'bg-cerulean',
  Customer: 'bg-green',
}

// The name is always shown, so colour is never the only signal
const Dot = ({ color, label }: { color: string; label: string }) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap">
    <span aria-hidden className={cn('size-2.5 shrink-0 rounded-full', color)} />
    {label}
  </span>
)

export const StageLabel = ({ stage }: { stage: Stage }) => (
  <Dot color={STAGE_DOT[stage]} label={stage} />
)

export const StatusLabel = ({ status }: { status: Status }) => (
  <Dot color={STATUS_DOT[status]} label={status} />
)

export const Badge = ({ children }: { children: string }) => (
  <span className="bg-alert inline-block rounded-md px-1.5 py-1 font-sans text-xs leading-none font-semibold tracking-normal text-white">
    {children}
  </span>
)
