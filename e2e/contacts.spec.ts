import type { Page } from '@playwright/test'
import { reset } from './app.ts'
import { expect, test } from './fixtures.ts'

test.beforeEach(() => reset())

const search = (page: Page) => page.getByRole('searchbox', { name: 'Search contacts' })
const rows = (page: Page) => page.locator('tbody tr')
const names = (page: Page) => page.locator('tbody tr td:first-child')

test('adds a contact that is still there after a refresh', async ({ page }) => {
  await page.goto('/contacts')
  await expect(page.getByText('1-50 of 60')).toBeVisible()

  await page.getByRole('button', { name: 'Add contact' }).click()
  const panel = page.getByRole('dialog', { name: 'Add contact' })
  await panel.getByLabel('Name').fill('Zelda Testperson')
  await panel.getByLabel('Email').fill('zelda@')
  await panel.getByRole('button', { name: 'Add contact' }).click()
  await expect(panel.getByText('Enter an email address such as name@example.com')).toBeVisible()
  await panel.getByLabel('Email').fill('zelda@example.com')
  await panel.getByLabel('Job title').fill('Buyer')
  await panel.getByLabel('Organization').selectOption({ label: 'Bluewater Freight' })
  await panel.getByRole('button', { name: 'Add contact' }).click()
  await expect(page.getByText('Contact added')).toBeVisible()

  await page.reload()
  await search(page).fill('zelda')
  const row = page.getByRole('row', { name: /Zelda Testperson/ })
  await expect(row).toContainText('Bluewater Freight')
  await expect(row).toContainText('Lead')
})

test('searches every column, sorts and pages', async ({ page }) => {
  await page.goto('/contacts')
  await search(page).fill('(212) 555-0107')
  await expect(rows(page)).toHaveCount(1)
  await search(page).fill('')
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(rows(page)).toHaveCount(10)
  await page.reload()
  await expect(page.getByText('51-60 of 60')).toBeVisible()
  await page.getByRole('button', { name: 'Email' }).click()
  await expect(page.getByText('1-50 of 60')).toBeVisible()
  const emails = await page.locator('tbody tr td:nth-child(4)').allTextContents()
  expect(emails).toEqual([...emails].sort((a, b) => a.localeCompare(b)))
})

test('filters by status, with counts, and keeps the filter', async ({ page, request }) => {
  const all: { status: string }[] = await (await request.get('/api/contacts')).json()
  const customers = all.filter((c) => c.status === 'Customer').length
  await page.goto('/contacts')
  const filter = page.getByRole('group', { name: 'Status' })
  await expect(filter.getByRole('button', { name: 'All 60' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await filter.getByRole('button', { name: `Customer ${customers}` }).click()
  await expect(page.getByText(`of ${customers}`)).toBeVisible()
  await page.reload()
  await expect(rows(page)).toHaveCount(Math.min(customers, 50))
  await expect(
    page.locator('tbody tr td:nth-child(6)').filter({ hasText: 'Customer' }),
  ).toHaveCount(Math.min(customers, 50))
})

test('edits and deletes a contact', async ({ page, request }) => {
  const all = await (await request.get('/api/contacts')).json()
  const target = all.find(
    (c: { deal_count: number; activity_count: number }) => c.deal_count > 0 && c.activity_count > 0,
  )
  await page.goto(`/contacts?q=${encodeURIComponent(target.email)}`)
  await page.getByRole('button', { name: `Edit ${target.name}` }).click()
  const panel = page.getByRole('dialog', { name: 'Edit contact' })
  await panel.getByLabel('Phone').fill('(212) 555-0999')
  await panel.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Contact saved')).toBeVisible()
  await page.reload()
  await expect(rows(page)).toContainText('(212) 555-0999')

  await page.getByRole('button', { name: `Delete ${target.name}` }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('will be kept, with no main contact.')
  await expect(dialog).toContainText('will be deleted')
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Contact deleted')).toBeVisible()
  await page.reload()
  await expect(page.getByText('No contacts match your search')).toBeVisible()
  await expect(names(page)).toHaveCount(0)
})
