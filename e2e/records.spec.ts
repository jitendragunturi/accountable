import type { APIRequestContext } from '@playwright/test'
import { reset } from './app.ts'
import { expect, test } from './fixtures.ts'

test.beforeEach(() => reset())

/** A deal with a main contact and an organization */
async function linkedDeal(request: APIRequestContext) {
  const deals = await (await request.get('/api/deals')).json()
  return deals.find(
    (d: { contact_id: number; stage: string }) => d.contact_id && d.stage === 'Proposal',
  )
}

test('each record page shows the records linked to it', async ({ page, request }) => {
  const deal = await linkedDeal(request)
  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByRole('heading', { level: 1, name: deal.name })).toBeVisible()

  await page.getByRole('link', { name: deal.organization_name }).click()
  await expect(page.getByRole('heading', { level: 1, name: deal.organization_name })).toBeVisible()
  const contacts = page.getByRole('region', { name: 'Contacts' })
  await expect(page.getByRole('region', { name: 'Deals' }).getByRole('link', { name: deal.name })).toBeVisible()

  await contacts.getByRole('link', { name: deal.contact_name }).click()
  await expect(page.getByRole('heading', { level: 1, name: deal.contact_name })).toBeVisible()
  await expect(page.getByRole('link', { name: deal.organization_name })).toBeVisible()
  await page.getByRole('region', { name: 'Deals' }).getByRole('link', { name: deal.name }).click()
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`))
})

test('logs an activity and follow-up, and shows it on both timelines', async ({ page, request }) => {
  const deal = await linkedDeal(request)
  await page.goto(`/deals/${deal.id}`)
  const timeline = page.getByRole('region', { name: 'Timeline' })

  await timeline.getByRole('button', { name: 'Log activity' }).click()
  await expect(timeline.getByText('Enter a description')).toBeVisible()
  await timeline.getByLabel('Description').fill('Agreed to a site visit')
  await timeline.getByLabel('Type').selectOption('Call')
  await timeline.getByLabel('Follow-up date').fill('2020-01-15')
  await timeline.getByRole('button', { name: 'Log activity' }).click()
  await expect(page.getByText('Activity logged')).toBeVisible()
  await expect(timeline.getByLabel('Description')).toHaveValue('')

  const entry = timeline.getByRole('listitem').filter({ hasText: 'Agreed to a site visit' })
  await expect(entry).toContainText('Overdue')
  await expect(entry).toContainText('Today')
  await page.reload()
  await expect(entry).toBeVisible()

  await page.goto(`/contacts/${deal.contact_id}`)
  await expect(entry).toBeVisible()
  await expect(entry.getByRole('link', { name: deal.name })).toBeVisible()

  await entry.getByRole('button', { name: 'Mark done' }).click()
  await expect(entry).toContainText('Followed up')
  await expect(entry).not.toContainText('Overdue')
  await entry.getByRole('button', { name: 'Mark not done' }).click()
  await expect(entry).toContainText('Overdue')

  await entry.getByRole('button', { name: /^Edit activity/ }).click()
  const panel = page.getByRole('dialog', { name: 'Edit activity' })
  await panel.getByLabel('Description').fill('Agreed to two site visits')
  await panel.getByRole('button', { name: 'Save changes' }).click()
  const edited = timeline.getByRole('listitem').filter({ hasText: 'Agreed to two site visits' })
  await expect(edited).toBeVisible()

  await edited.getByRole('button', { name: /^Delete activity/ }).click()
  await expect(page.getByRole('alertdialog')).toContainText('This activity will be deleted.')
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(edited).toHaveCount(0)
})

test('changing the stage on a deal page adds to both timelines', async ({ page, request }) => {
  const deal = await linkedDeal(request)
  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('combobox', { name: 'Stage', exact: true }).selectOption('Won')
  await expect(page.getByText('Moved to Won')).toBeVisible()
  const moved = page.getByRole('region', { name: 'Timeline' }).getByText('Moved from Proposal to Won')
  await expect(moved).toBeVisible()
  await page.goto(`/contacts/${deal.contact_id}`)
  await expect(moved.first()).toBeVisible()
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Customer')
})

test('adds a contact and a deal from an organization, and deletes it', async ({ page }) => {
  await page.goto('/organizations/1')
  await page.getByRole('button', { name: 'Add contact' }).click()
  let panel = page.getByRole('dialog', { name: 'Add contact' })
  await expect(panel.getByLabel('Organization')).toHaveValue('1')
  await panel.getByLabel('Name').fill('Nia Newcontact')
  await panel.getByRole('button', { name: 'Add contact' }).click()
  await expect(page.getByRole('link', { name: 'Nia Newcontact' })).toBeVisible()

  await page.getByRole('button', { name: 'Add deal' }).click()
  panel = page.getByRole('dialog', { name: 'Add deal' })
  await expect(panel.getByLabel('Organization')).toHaveValue('1')
  await panel.getByLabel('Name').fill('Brand new deal')
  await panel.getByLabel('Value in dollars').fill('100')
  await panel.getByRole('button', { name: 'Add deal' }).click()
  await expect(page.getByRole('link', { name: 'Brand new deal' })).toBeVisible()

  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page).toHaveURL(/\/organizations$/)
  await expect(page.getByText('1-24 of 24')).toBeVisible()
})

test.describe('an address with nothing behind it', () => {
  test.use({ allowedErrors: [/404 \(Not Found\)/] })

  test('shows Not found', async ({ page }) => {
    for (const path of ['/deals/99999', '/contacts/abc', '/nowhere']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1, name: 'Not found' })).toBeVisible()
    }
  })
})
