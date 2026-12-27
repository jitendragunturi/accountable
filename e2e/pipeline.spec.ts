import type { Locator, Page } from '@playwright/test'
import { reset } from './app.ts'
import { CARD } from './board.ts'
import { expect, test } from './fixtures.ts'

test.beforeEach(async ({ page }) => {
  reset()
  await page.goto('/pipeline')
  await expect(column(page, 'New').locator(CARD)).toHaveCount(6)
})

const column = (page: Page, stage: string) => page.getByRole('region', { name: stage, exact: true })
const names = (page: Page, stage: string) =>
  column(page, stage).locator(`${CARD} h3`).allTextContents()
const card = (page: Page, stage: string, index: number) =>
  column(page, stage).locator(CARD).nth(index)
const heading = (page: Page, stage: string) => column(page, stage).locator('header')
const totals = (page: Page) => page.getByRole('group', { name: 'Open deals' })

const saved = (page: Page) =>
  page.waitForResponse((response) => response.url().endsWith('/move') && response.ok())

async function dragByMouse(page: Page, from: Locator, to: Locator, below = 0) {
  const start = (await from.boundingBox())!
  const end = (await to.boundingBox())!
  const x = start.x + start.width / 2
  await page.mouse.move(x, start.y + start.height / 2)
  await page.mouse.down()
  await page.mouse.move(x, start.y + start.height / 2 + 10, { steps: 5 })
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2 + below, { steps: 20 })
  await page.waitForTimeout(300)
  await page.mouse.up()
}

async function dragByKeyboard(page: Page, from: Locator, keys: string[]) {
  await from.focus()
  for (const key of ['Space', ...keys, 'Space']) {
    await page.keyboard.press(key)
    // The library animates each step before it takes the next
    await page.waitForTimeout(250)
  }
}

test('drags within a column by mouse, and stays after a refresh', async ({ page }) => {
  const [first, second, third, ...rest] = await names(page, 'New')
  const response = saved(page)
  await dragByMouse(page, card(page, 'New', 0), card(page, 'New', 2), 10)
  await response
  const expected = [second, third, first, ...rest]
  await expect(column(page, 'New').locator(`${CARD} h3`)).toHaveText(expected)
  await page.reload()
  await expect(column(page, 'New').locator(`${CARD} h3`)).toHaveText(expected)
})

test('drags to another column by mouse, changing totals and probability', async ({ page }) => {
  const [moving] = await names(page, 'New')
  const openValue = await totals(page).textContent()
  const newHeading = await heading(page, 'New').textContent()
  const response = saved(page)
  await dragByMouse(page, card(page, 'New', 0), card(page, 'Qualified', 1), -10)
  await response

  expect((await names(page, 'Qualified'))[1]).toBe(moving)
  await expect(column(page, 'Qualified').locator(CARD).nth(1)).toContainText('25%')
  await expect(heading(page, 'Qualified')).toContainText('Qualified 6')
  expect(await heading(page, 'New').textContent()).not.toBe(newHeading)
  // Both stages are open, so only the expected revenue changes
  expect(await totals(page).textContent()).not.toBe(openValue)
  const after = await names(page, 'Qualified')
  await page.reload()
  await expect(column(page, 'Qualified').locator(`${CARD} h3`)).toHaveText(after)

  await page.goto(`/deals?q=${encodeURIComponent(moving)}`)
  await expect(page.locator('tbody tr').first()).toContainText('Qualified')
  await expect(page.locator('tbody tr').first()).toContainText('25%')
})

test('moves cards by keyboard, within and between columns', async ({ page }) => {
  const [first, second, ...rest] = await names(page, 'New')
  let response = saved(page)
  await dragByKeyboard(page, card(page, 'New', 0), ['ArrowDown'])
  await response
  await expect(column(page, 'New').locator(`${CARD} h3`)).toHaveText([second, first, ...rest])

  response = saved(page)
  await dragByKeyboard(page, card(page, 'New', 0), ['ArrowRight'])
  await response
  await expect(column(page, 'New').locator(`${CARD} h3`)).toHaveText([first, ...rest])
  const qualified = await names(page, 'Qualified')
  expect(qualified).toContain(second)
  await page.reload()
  await expect(column(page, 'Qualified').locator(`${CARD} h3`)).toHaveText(qualified)
  await expect(column(page, 'New').locator(`${CARD} h3`)).toHaveText([first, ...rest])
})

test('shows the drop and its figures before the save has finished', async ({ page }) => {
  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/deals/*/move', async (route) => {
    await held
    await route.continue()
  })
  const before = await totals(page).textContent()
  await dragByKeyboard(page, card(page, 'New', 0), ['ArrowRight'])
  await expect(column(page, 'New').locator(CARD)).toHaveCount(5)
  await expect(heading(page, 'New')).toContainText('New 5')
  await expect(totals(page)).not.toHaveText(before!)
  const response = saved(page)
  release()
  await response
  await expect(column(page, 'New').locator(CARD)).toHaveCount(5)
})

test.describe('when saving fails', () => {
  test.use({ allowedError: /500/ })

  test('puts the card back and says so', async ({ page }) => {
    await page.route('**/api/deals/*/move', (route) => route.fulfill({ status: 500 }))
    const before = await names(page, 'New')
    const figures = await totals(page).textContent()
    await dragByKeyboard(page, card(page, 'New', 0), ['ArrowRight'])
    await expect(page.getByText("Couldn't save that move")).toBeVisible()
    await expect(column(page, 'New').locator(`${CARD} h3`)).toHaveText(before)
    await expect(totals(page)).toHaveText(figures!)
  })
})

test('adds a deal straight into a column, at the top', async ({ page }) => {
  await page.getByRole('button', { name: 'Add deal in Proposal' }).click()
  const panel = page.getByRole('dialog', { name: 'Add deal' })
  await expect(panel.getByLabel('Stage')).toHaveValue('Proposal')
  await expect(panel.getByLabel('Probability %')).toHaveValue('50')
  await panel.getByLabel('Name').fill('Straight into Proposal')
  await panel.getByLabel('Organization').selectOption({ label: 'Bluewater Freight' })
  await panel.getByLabel('Value in dollars').fill('4000')
  await panel.getByRole('button', { name: 'Add deal' }).click()
  await expect(card(page, 'Proposal', 0)).toContainText('Straight into Proposal')
})

test('late deals show a badge, and a card opens its deal', async ({ page }) => {
  await expect(page.locator(CARD).getByText('Late', { exact: true })).toHaveCount(4)
  const [name] = await names(page, 'New')
  await card(page, 'New', 0).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  await page.goBack()
  await card(page, 'New', 0).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
})
