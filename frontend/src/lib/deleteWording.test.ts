import { expect, test } from 'vitest'
import {
  activityDeletion,
  contactDeletion,
  dealDeletion,
  organizationDeletion,
} from './deleteWording'

test('organization: many, one and none', () => {
  expect(organizationDeletion({ contact_count: 3, deal_count: 2 })).toEqual([
    '3 contacts and 2 deals will be kept, with no organization.',
  ])
  expect(organizationDeletion({ contact_count: 1, deal_count: 0 })).toEqual([
    '1 contact will be kept, with no organization.',
  ])
  expect(organizationDeletion({ contact_count: 0, deal_count: 0 })).toEqual([])
})

test('contact: many, one and none', () => {
  expect(contactDeletion({ deal_count: 2, activity_count: 4, open_follow_up_count: 1 })).toEqual([
    '2 deals will be kept, with no main contact.',
    '4 activities will be deleted, including 1 open follow-up.',
  ])
  expect(contactDeletion({ deal_count: 0, activity_count: 1, open_follow_up_count: 0 })).toEqual([
    '1 activity will be deleted.',
  ])
  expect(contactDeletion({ deal_count: 0, activity_count: 0, open_follow_up_count: 0 })).toEqual([])
})

test('deal: many, one and none', () => {
  const deal = (activity_count: number, stage_change_count: number, open_follow_up_count = 0) =>
    dealDeletion({ activity_count, stage_change_count, open_follow_up_count })
  expect(deal(5, 2)).toEqual(["5 activities and the deal's stage history will be deleted."])
  expect(deal(5, 2, 2)).toEqual([
    "5 activities, including 2 open follow-ups, and the deal's stage history will be deleted.",
  ])
  expect(deal(1, 0)).toEqual(['1 activity will be deleted.'])
  expect(deal(0, 1)).toEqual(["The deal's stage history will be deleted."])
  expect(deal(0, 0)).toEqual([])
})

test('activity', () => {
  expect(activityDeletion()).toEqual(['This activity will be deleted.'])
})
