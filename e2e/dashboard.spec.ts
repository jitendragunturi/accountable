import type { APIRequestContext } from '@playwright/test'
import { reset } from './app.ts'
import { CARD } from './board.ts'
import { expect, test } from './fixtures.ts'
import { chooseStage } from './stage.ts'

test.beforeEach(() => reset())

const figures = async (request: APIRequestContext) => (await request.get('/api/dashboard')).json()
const dollars = (amount: number) => `$${amount.toLocaleString('en-US')}`

test('every section shows sample data', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'This month' })).toContainText(/\$\d/)
  await expect(page.locator('.recharts-area')).toBeVisible()
  await expect(page.locator('.recharts-bar-rectangle').first()).toBeVisible()
  await expect(page.locator('.recharts-funnel-trapezoid')).toHaveCount(5)
  await expect(page.getByRole('region', { name: 'Open pipeline' }).getByRole('link')).toHaveCount(4)
  await expect(page.getByRole('region', { name: 'Follow-ups' }).getByRole('listitem')).toHaveCount(
    9,
  )
  await expect(
    page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem'),
  ).toHaveCount(10)
  for (const path of ['organizations', 'contacts', 'deals']) {
    await page.goto(`/${path}`)
    await expect(page.locator('tbody tr').first()).toBeVisible()
  }
  await page.goto('/pipeline')
  await expect(page.locator(CARD).first()).toBeVisible()
})

test('winning a deal changes the figures', async ({ page, request }) => {
  const before = await figures(request)
  const deals = await (await request.get('/api/deals')).json()
  const deal = deals.find((d: { stage: string }) => d.stage === 'Negotiation')
  const month = page.getByRole('region', { name: 'This month' })
  await page.goto('/')
  await expect(month).toContainText(dollars(before.this_month.revenue))

  await page.goto(`/deals/${deal.id}`)
  await chooseStage(page, 'Won')
  await expect(page.getByText('Moved to Won')).toBeVisible()
  await page.getByRole('link', { name: 'Dashboard' }).click()

  await expect(month).toContainText(dollars(before.this_month.revenue + deal.value))
  await expect(month).toContainText(dollars(before.open.value - deal.value))
  await expect(page.getByRole('region', { name: 'Recent activity' })).toContainText(
    'Moved from Negotiation to Won',
  )
})

test('a new follow-up shows, can be marked done, and undone', async ({ page, request }) => {
  const deals = await (await request.get('/api/deals')).json()
  const deal = deals.find(
    (d: { contact_id: number; stage: string }) => d.contact_id && d.stage === 'New',
  )
  await page.goto(`/deals/${deal.id}`)
  const timeline = page.getByRole('region', { name: 'Timeline' })
  await timeline.getByLabel('Description').fill('Send the floor plan')
  await timeline.getByLabel('Follow-up date').fill('2020-03-01')
  await timeline.getByRole('button', { name: 'Log activity' }).click()
  await expect(page.getByText('Activity logged')).toBeVisible()

  await page.getByRole('link', { name: 'Dashboard' }).click()
  const followUps = page.getByRole('region', { name: 'Follow-ups' })
  const item = followUps.getByRole('listitem').filter({ hasText: 'Send the floor plan' })
  // The oldest is first
  await expect(followUps.getByRole('listitem').first()).toContainText('Send the floor plan')
  await expect(item).toContainText('Overdue')
  await expect(item).toContainText(`${deal.contact_name}, ${deal.name}`)
  await expect(page.getByRole('region', { name: 'Recent activity' })).toContainText(
    'Send the floor plan',
  )

  await item.getByRole('button', { name: 'Mark done: Send the floor plan' }).click()
  await expect(item).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(item).toHaveCount(1)
  await item.getByRole('button', { name: 'Mark done: Send the floor plan' }).click()
  await expect(item).toHaveCount(0)
  await page.reload()
  await expect(followUps.getByRole('listitem')).toHaveCount(9)
})

test('figures link to the records behind them', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /Revenue won this month/ }).click()
  await expect(page.locator('tbody tr').first()).toContainText('Won')
  await page.goBack()
  await page
    .getByRole('region', { name: 'Open pipeline' })
    .getByRole('link', { name: /Proposal/ })
    .click()
  await expect(page).toHaveURL(/\/pipeline$/)
  await page.goBack()
  const first = page.getByRole('region', { name: 'Follow-ups' }).getByRole('listitem').first()
  const text = await first.getByRole('link').textContent()
  await first.getByRole('link').click()
  await expect(page.getByRole('region', { name: 'Timeline' })).toContainText(text!)
})

test('an empty app still has a dashboard', async ({ page }) => {
  reset(['--empty'])
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'This month' })).toContainText('$0')
  await expect(page.getByText('No follow-ups.')).toBeVisible()
  await expect(page.getByText('Nothing logged yet')).toBeVisible()
})
