import { expect, test } from 'vitest'
import { contactSchema, dealSchema } from './schemas'

function messages(result: { error?: { issues: { path: PropertyKey[]; message: string }[] } }) {
  return Object.fromEntries((result.error?.issues ?? []).map((i) => [i.path.join('.'), i.message]))
}

const contact = {
  name: 'Ada',
  email: '',
  phone: '',
  job_title: '',
  organization_id: '',
  status: 'Lead',
}
const deal = {
  name: 'Vans',
  organization_id: '1',
  contact_id: '',
  stage: 'New',
  value: '$12,500',
  probability: '10',
  close_date: '',
}

test('contact messages', () => {
  expect(contactSchema.safeParse(contact).success).toBe(true)
  expect(messages(contactSchema.safeParse({ ...contact, name: ' ', email: 'ada@' }))).toEqual({
    name: 'Enter a name',
    email: 'Enter an email address such as name@example.com',
  })
})

test('deal messages', () => {
  expect(dealSchema(true).safeParse(deal).success).toBe(true)
  const wrong = { ...deal, name: '', organization_id: '', value: '10.5', probability: '101' }
  expect(messages(dealSchema(true).safeParse(wrong))).toEqual({
    name: 'Enter a name',
    organization_id: 'Choose an organization',
    value: 'Enter a whole number of dollars, 0 or more',
    probability: 'Enter a whole number from 0 to 100',
  })
  expect(dealSchema(false).safeParse({ ...deal, organization_id: '' }).success).toBe(true)
})

test('a won or lost deal needs a close date that has happened', () => {
  const won = { ...deal, stage: 'Won', probability: '100' }
  expect(messages(dealSchema(true).safeParse(won))).toEqual({ close_date: 'Enter the close date' })
  expect(messages(dealSchema(true).safeParse({ ...won, close_date: '2999-01-01' }))).toEqual({
    close_date: "A closed deal's close date can't be in the future",
  })
})
