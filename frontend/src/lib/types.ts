import type { Stage } from './stages'

export type Status = 'Lead' | 'Qualified' | 'Customer'
export type ActivityType = 'Note' | 'Call' | 'Email'

type Stored = { id: number; created_at: string; updated_at: string }

export type Organization = Stored & {
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  contact_count: number
  deal_count: number
  open_deal_count: number
  open_value: number
}

export type Contact = Stored & {
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  status: Status
  organization_id: number | null
  organization_name: string | null
  deal_count: number
  activity_count: number
  open_follow_up_count: number
}

export type Deal = Stored & {
  name: string
  organization_id: number | null
  organization_name: string | null
  contact_id: number | null
  contact_name: string | null
  stage: Stage
  value: number
  probability: number
  close_date: string | null
  expected_close_date: string | null
  position: number
  activity_count: number
  open_follow_up_count: number
  stage_change_count: number
}

export type OrganizationDetail = Organization & { contacts: Contact[]; deals: Deal[] }
export type ContactDetail = Contact & { deals: Deal[] }

export type TimelineEntry = {
  id: number
  at: string
  description: string
  deal_id: number | null
  deal_name: string | null
  contact_id?: number | null
  contact_name?: string | null
} & (
  | { kind: 'activity'; type: ActivityType; follow_up_date: string | null; done: boolean }
  | { kind: 'stage_change' }
)

export type ActivityEntry = Extract<TimelineEntry, { kind: 'activity' }>

export type FollowUp = {
  id: number
  description: string
  follow_up_date: string
  deal_id: number | null
  deal_name: string | null
  contact_id: number | null
  contact_name: string | null
}

type Won = { revenue: number; count: number }

export type Dashboard = {
  this_month: Won
  last_month: Won
  open: { count: number; value: number; expected: number }
  months: (Won & { month: string })[]
  pipeline: { stage: Stage; count: number; value: number; expected: number }[]
  funnel: { stage: Stage; count: number; value: number }[]
  follow_ups: FollowUp[]
  recent: TimelineEntry[]
}
