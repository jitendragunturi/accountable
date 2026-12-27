import type { Page } from '@playwright/test'
import { reset } from './app.ts'
import { expect, test } from './fixtures.ts'

test.beforeEach(() => reset())

const search = (page: Page) => page.getByRole('searchbox', { name: 'Search organizations' })
const rows = (page: Page) => page.locator('tbody tr')
const names = (page: Page) => page.locator('tbody tr td:first-child')

test('adds an organization that is still there after a refresh', async ({ page }) => {
  await page.goto('/organizations')
  await expect(rows(page)).toHaveCount(25)

  await page.getByRole('button', { name: 'Add organization' }).click()
  const panel = page.getByRole('dialog', { name: 'Add organization' })
  await panel.getByRole('button', { name: 'Add organization' }).click()
  await expect(panel.getByText('Enter a name')).toBeVisible()
  await panel.getByLabel('Name').fill('Zephyr Test Co')
  await panel.getByLabel('Website').fill('zephyr.example.com')
  await panel.getByLabel('Industry').fill('Aviation')
  await panel.getByRole('button', { name: 'Add organization' }).click()

  await expect(page.getByText('Organization added')).toBeVisible()
  await expect(panel).toBeHidden()
  await page.reload()
  const row = page.getByRole('row', { name: /Zephyr Test Co/ })
  await expect(row.getByRole('link', { name: 'zephyr.example.com' })).toBeVisible()
  await expect(row).toContainText('Aviation')
})

test('searches by name, website and industry, and says when nothing matches', async ({ page }) => {
  await page.goto('/organizations')
  await search(page).fill('bluewater')
  await expect(names(page)).toHaveText(['Bluewater Freight'])
  await search(page).fill('quillonsystems.example')
  await expect(names(page)).toHaveText(['Quillon Systems'])
  await search(page).fill('healthcare')
  await expect(rows(page)).toHaveCount(3)
  await page.reload()
  await expect(search(page)).toHaveValue('healthcare')
  await expect(rows(page)).toHaveCount(3)
  await search(page).fill('zzz')
  await expect(page.getByText('No organizations match your search')).toBeVisible()
})

test('typing in the middle of the search keeps the cursor there', async ({ page }) => {
  await page.goto('/organizations')
  await search(page).pressSequentially('bluwater')
  for (let i = 0; i < 5; i += 1) await search(page).press('ArrowLeft')
  await search(page).pressSequentially('e')
  await expect(search(page)).toHaveValue('bluewater')
})

test('sorts from the column headings, and keeps the sort after a refresh', async ({ page }) => {
  await page.goto('/organizations')
  const sorted = async () => {
    const found = await names(page).allTextContents()
    return [...found].sort((a, b) => a.localeCompare(b))
  }
  await expect(rows(page)).toHaveCount(25)
  expect(await names(page).allTextContents()).toEqual(await sorted())

  await page.getByRole('button', { name: 'Name' }).click()
  await expect(page.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  expect(await names(page).allTextContents()).toEqual((await sorted()).reverse())

  await page.getByRole('button', { name: 'Open value' }).click()
  await page.getByRole('button', { name: 'Open value' }).click()
  await page.reload()
  await expect(page.getByRole('columnheader', { name: 'Open value' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  const values = await page.locator('tbody tr td:nth-child(6)').allTextContents()
  const amounts = values.map((value) => Number(value.replace(/[$,]/g, '')))
  expect(amounts).toEqual([...amounts].sort((a, b) => b - a))
  expect(amounts[0]).toBeGreaterThan(0)
})

test('edits an organization', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Edit Bluewater Freight' }).click()
  const panel = page.getByRole('dialog', { name: 'Edit organization' })
  await expect(panel.getByLabel('Industry')).toHaveValue('Logistics')
  await panel.getByLabel('Name').fill('Bluewater Shipping')

  // Closing with unsaved changes asks first
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Keep editing' }).click()
  await panel.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Organization saved')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('link', { name: 'Bluewater Shipping' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Bluewater Freight' })).toHaveCount(0)
})

test('deletes after saying what will happen', async ({ page, request }) => {
  const all = await (await request.get('/api/organizations')).json()
  const target = all.find(
    (o: { contact_count: number; deal_count: number }) => o.contact_count > 1 && o.deal_count > 1,
  )
  await page.goto('/organizations')
  await page.getByRole('button', { name: `Delete ${target.name}` }).click()
  const dialog = page.getByRole('alertdialog', { name: `Delete ${target.name}?` })
  await expect(dialog).toContainText(
    `${target.contact_count} contacts and ${target.deal_count} deals will be kept, with no organization.`,
  )
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(rows(page)).toHaveCount(25)

  await page.getByRole('button', { name: `Delete ${target.name}` }).click()
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Organization deleted')).toBeVisible()
  await page.reload()
  await expect(rows(page)).toHaveCount(24)
  await expect(page.getByRole('link', { name: target.name })).toHaveCount(0)
})

test('the Back button returns to the same search and sort', async ({ page }) => {
  await page.goto('/organizations')
  await search(page).fill('er')
  await page.getByRole('button', { name: 'Industry' }).click()
  const before = await names(page).allTextContents()
  await names(page).first().getByRole('link').click()
  await expect(page).toHaveURL(/\/organizations\/\d+$/)
  await page.goBack()
  await expect(search(page)).toHaveValue('er')
  await expect(names(page)).toHaveText(before)
})

test('an empty app says what to do next', async ({ page }) => {
  reset(['--empty'])
  await page.goto('/organizations')
  await expect(page.getByText('No organizations yet')).toBeVisible()
})
