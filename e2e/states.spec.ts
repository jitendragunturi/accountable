import { reset } from './app.ts'
import { CARD } from './board.ts'
import { expect, test } from './fixtures.ts'

test.beforeEach(() => reset())

test.describe('when loading fails', () => {
  test.use({ allowedError: /500/ })

  for (const [path, api, what] of [
    ['/', 'dashboard', 'the dashboard'],
    ['/organizations', 'organizations', 'organizations'],
    ['/contacts', 'contacts', 'contacts'],
    ['/deals', 'deals', 'deals'],
    ['/pipeline', 'deals', 'the pipeline'],
    ['/deals/1', 'deals/1', 'this deal'],
  ]) {
    test(`${path} says so and can try again`, async ({ page }) => {
      let failing = true
      await page.route(`**/api/${api}`, (route) =>
        failing ? route.fulfill({ status: 500 }) : route.continue(),
      )
      await page.goto(path)
      await expect(page.getByRole('alert')).toHaveText(`Couldn't load ${what}`)
      failing = false
      await page.getByRole('button', { name: 'Try again' }).click()
      await expect(page.getByRole('alert')).toHaveCount(0)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    })
  }
})

test('leaving with a half-filled form asks first', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('link', { name: 'Organizations', exact: true }).click()
  await page.getByRole('button', { name: 'Add organization' }).click()
  const panel = page.getByRole('dialog', { name: 'Add organization' })
  await panel.getByLabel('Name').fill('Half typed')
  await page.goBack()
  const question = page.getByRole('alertdialog', { name: 'Discard your changes?' })
  await question.getByRole('button', { name: 'Keep editing' }).click()
  await expect(panel.getByLabel('Name')).toHaveValue('Half typed')
  await page.goBack()
  await question.getByRole('button', { name: 'Discard' }).click()
  await expect(page).toHaveURL(/\/deals$/)
  await expect(panel).toHaveCount(0)
})

test('an empty board says what to do next', async ({ page }) => {
  reset(['--empty'])
  await page.goto('/pipeline')
  await expect(page.getByText('No deals yet.')).toBeVisible()
})

test('everything comes from this computer', async ({ page, baseURL }) => {
  const elsewhere: string[] = []
  await page.context().route('**/*', (route) => {
    const url = route.request().url()
    if (url.startsWith(baseURL!)) return route.continue()
    elsewhere.push(url)
    return route.abort()
  })
  for (const path of [
    '/',
    '/organizations',
    '/contacts',
    '/deals',
    '/pipeline',
    '/deals/1',
    '/contacts/1',
    '/organizations/1',
  ]) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
  }
  await page.goto('/')
  // The mono font is only used by figures, so wait for them
  await expect(page.getByRole('region', { name: 'This month' })).toContainText('$')
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].filter((font) => font.status === 'loaded').map((font) => font.family)
  })
  expect(fonts.join()).toContain('Instrument Sans')
  expect(fonts.join()).toContain('JetBrains Mono')
  expect(fonts.join()).toContain('Instrument Serif')
  expect(elsewhere).toEqual([])
})

test('a form can be used by keyboard, and focus goes back where it was', async ({ page }) => {
  await page.goto('/organizations')
  const add = page.getByRole('button', { name: 'Add organization' })
  await add.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Close' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(add).toBeFocused()

  await page.keyboard.press('Enter')
  await page.getByLabel('Name').fill('Keyboard Co')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Organization added')).toBeVisible()
  await expect(add).toBeFocused()

  const remove = page.getByRole('button', { name: 'Delete Amberlight Hotels' })
  await remove.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await expect(remove).toBeFocused()
})

test('a card reached with the Tab key shows a focus outline', async ({ page }) => {
  await page.goto('/pipeline')
  await page.getByRole('button', { name: 'Add deal in New' }).focus()
  await page.keyboard.press('Tab')
  const card = page.getByRole('region', { name: 'New', exact: true }).locator(CARD).first()
  // The column that scrolls may take a Tab of its own first
  if (!(await card.evaluate((element) => element === document.activeElement))) {
    await page.keyboard.press('Tab')
  }
  await expect(card).toBeFocused()
  await expect(card).toHaveCSS('outline-style', 'solid')
})
