// What the delete dialog says will happen. Anything that doesn't apply is left out.

const count = (number: number, one: string, many = `${one}s`) =>
  `${number} ${number === 1 ? one : many}`

const including = (openFollowUps: number) =>
  openFollowUps ? `, including ${count(openFollowUps, 'open follow-up')}` : ''

export function organizationDeletion(record: { contact_count: number; deal_count: number }) {
  const kept = [
    record.contact_count && count(record.contact_count, 'contact'),
    record.deal_count && count(record.deal_count, 'deal'),
  ].filter(Boolean)
  return kept.length ? [`${kept.join(' and ')} will be kept, with no organization.`] : []
}

export function contactDeletion(record: {
  deal_count: number
  activity_count: number
  open_follow_up_count: number
}) {
  const lines: string[] = []
  if (record.deal_count) {
    lines.push(`${count(record.deal_count, 'deal')} will be kept, with no main contact.`)
  }
  if (record.activity_count) {
    const activities = count(record.activity_count, 'activity', 'activities')
    lines.push(`${activities} will be deleted${including(record.open_follow_up_count)}.`)
  }
  return lines
}

export function dealDeletion(record: {
  activity_count: number
  open_follow_up_count: number
  stage_change_count: number
}) {
  const history = record.stage_change_count ? "the deal's stage history" : ''
  if (!record.activity_count) {
    return history ? ["The deal's stage history will be deleted."] : []
  }
  const activities =
    count(record.activity_count, 'activity', 'activities') + including(record.open_follow_up_count)
  if (!history) return [`${activities} will be deleted.`]
  const comma = record.open_follow_up_count ? ',' : ''
  return [`${activities}${comma} and ${history} will be deleted.`]
}

export const activityDeletion = () => ['This activity will be deleted.']
