import type { Page } from '@playwright/test'
import { reset } from './app.ts'
import { expect, test } from './fixtures.ts'

test.beforeEach(() => reset())

const search = (page: Page) => page.getByRole('searchbox', { name: 'Search deals' })
const rows = (page: Page) => page.locator('tbody tr')

test('adds a deal that is still there after a refresh', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: 'Add deal' }).click()
  const panel = page.getByRole('dialog', { name: 'Add deal' })
  await panel.getByRole('button', { name: 'Add deal' }).click()
  await expect(panel.getByText('Enter a name')).toBeVisible()
  await expect(panel.getByText('Choose an organization')).toBeVisible()
  await expect(panel.getByText('Enter a whole number of dollars, 0 or more')).toBeVisible()

  await panel.getByLabel('Name').fill('Zeppelin hangar')
  await panel.getByLabel('Organization').selectOption({ label: 'Bluewater Freight' })
  // The organization's own contacts are listed first
  await expect(panel.locator('optgroup').first()).toHaveAttribute('label', 'At this organization')
  await panel.getByLabel('Value in dollars').fill('12,500')
  await expect(panel.getByLabel('Probability %')).toHaveValue('10')
  await panel.getByLabel('Stage').selectOption('Proposal')
  await expect(panel.getByLabel('Probability %')).toHaveValue('50')
  await panel.getByRole('button', { name: 'Add deal' }).click()
  await expect(page.getByText('Deal added')).toBeVisible()

  await page.reload()
  await search(page).fill('zeppelin')
  const row = page.getByRole('row', { name: /Zeppelin hangar/ })
  await expect(row).toContainText('Proposal')
  await expect(row).toContainText('$12,500')
  await expect(row).toContainText('50%')
})

test('is first sorted by close date, and sorts stage in pipeline order', async ({ page }) => {
  await page.goto('/deals')
  await expect(page.getByRole('columnheader', { name: 'Close date' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await expect(rows(page)).toHaveCount(50)
  const cells = await page.locator('tbody tr td:nth-child(7) .num').allTextContents()
  const times = cells.map((date) => Date.parse(date))
  expect(times).toEqual([...times].sort((a, b) => a - b))
  await page.getByRole('button', { name: 'Stage' }).click()
  const order = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']
  const stages = await page.locator('tbody tr td:nth-child(4)').allTextContents()
  const places = stages.map((stage) => order.indexOf(stage))
  expect(places).toEqual([...places].sort((a, b) => a - b))
  await search(page).fill('negotiation')
  await expect(rows(page)).toHaveCount(4)
})

test('late deals show a badge', async ({ page }) => {
  await page.goto('/deals?sort=stage')
  await expect(page.getByText('Late', { exact: true })).toHaveCount(4)
})

test('edits and deletes a deal', async ({ page }) => {
  await page.goto('/deals?sort=stage')
  const name = (await rows(page).first().locator('td').first().textContent())!
  await page.getByRole('button', { name: `Edit ${name}`, exact: true }).click()
  const panel = page.getByRole('dialog', { name: 'Edit deal' })
  await panel.getByLabel('Stage').selectOption('Won')
  await expect(panel.getByLabel('Probability %')).toHaveValue('100')
  await expect(panel.getByLabel('Probability %')).not.toBeEditable()
  await expect(panel.getByLabel('Close date')).not.toHaveValue('')
  await panel.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Deal saved')).toBeVisible()

  await page.reload()
  await search(page).fill(name)
  const row = page.getByRole('row').filter({ has: page.getByRole('link', { name, exact: true }) })
  await expect(row).toContainText('Won')
  await expect(row).toContainText('100%')

  await page.getByRole('button', { name: `Delete ${name}`, exact: true }).click()
  const dialog = page.getByRole('alertdialog', { name: `Delete ${name}?` })
  await expect(dialog).toContainText("deal's stage history")
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Deal deleted')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('link', { name, exact: true })).toHaveCount(0)
})
