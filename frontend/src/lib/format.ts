import { isOpen, type Stage } from './stages'

const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})
const shortDollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
})
const days = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

/** `$48,000` */
export const money = (amount: number) => dollars.format(amount)

/** `$48K`, for chart axes only */
export const shortMoney = (amount: number) => shortDollars.format(amount)

/** `Jan 12, 2027` from `2027-01-12`, without moving it between time zones */
export function formatDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return days.format(new Date(year, month - 1, day))
}

/** The computer's local date as `2027-01-12` */
export function localDate(moment: Date = new Date()): string {
  const month = String(moment.getMonth() + 1).padStart(2, '0')
  const day = String(moment.getDate()).padStart(2, '0')
  return `${moment.getFullYear()}-${month}-${day}`
}

const times = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })

/** `Today, 9:42 AM`, `Yesterday, 4:25 PM` or `Dec 18, 2026`, from a UTC time */
export function formatMoment(moment: string, today: Date = new Date()): string {
  const when = new Date(moment)
  const date = localDate(when)
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  if (date === localDate(today)) return `Today, ${times.format(when)}`
  if (date === localDate(yesterday)) return `Yesterday, ${times.format(when)}`
  return days.format(when)
}

export type FollowUpState = 'overdue' | 'today' | 'upcoming'

export function followUpState(date: string, today: string = localDate()): FollowUpState {
  if (date < today) return 'overdue'
  return date === today ? 'today' : 'upcoming'
}

/** A UTC time as the local `2027-01-12T09:30` that a date and time box takes */
export function localDateTime(moment: Date = new Date()): string {
  const hours = String(moment.getHours()).padStart(2, '0')
  const minutes = String(moment.getMinutes()).padStart(2, '0')
  return `${localDate(moment)}T${hours}:${minutes}`
}

/** A deal is late when it's open and its close date is before today */
export function isLate(
  deal: { stage: Stage; close_date: string | null },
  today: string = localDate(),
): boolean {
  return isOpen(deal.stage) && deal.close_date !== null && deal.close_date < today
}
