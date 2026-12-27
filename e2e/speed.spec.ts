// The spec's limits, with 1,000 each of organizations, contacts and deals and 5,000 activities
import type { Page } from '@playwright/test'
import { fillFullSize, reset } from './app.ts'
import { CARD } from './board.ts'
import { expect, test } from './fixtures.ts'

test.beforeAll(() => fillFullSize())
test.afterAll(() => reset())

const PAGES: [string, string][] = [
  ['/', 'section[aria-label="Recent activity"] li'],
  ['/organizations', 'tbody tr'],
  ['/contacts', 'tbody tr'],
  ['/deals', 'tbody tr'],
  // Only cards have these. CARD is slow enough to find that it would be timed too
  ['/pipeline', 'h3'],
  ['/organizations/500', 'section[aria-label="Deals"] li'],
  ['/contacts/500', 'section[aria-label="Timeline"] form'],
  ['/deals/500', 'section[aria-label="Timeline"] form'],
]

test('pages show their data within 1 second', async ({ page }) => {
  for (const [path, data] of PAGES) {
    // The first visit to a page also has the development server prepare its code
    await page.goto(path)
    await page.locator(data).first().waitFor()
    const start = Date.now()
    await page.goto(path)
    await page.locator(data).first().waitFor()
    expect(Date.now() - start, `${path} in milliseconds`).toBeLessThan(1000)
  }
})

/** Milliseconds from doing something in the page until it has been drawn */
function timed(page: Page, action: { click: string } | { type: string }) {
  return page.evaluate(async (todo) => {
    const start = performance.now()
    if ('click' in todo) {
      const buttons = [...document.querySelectorAll('button')]
      buttons.find((button) => button.textContent!.trim().startsWith(todo.click))!.click()
    } else {
      const box = document.querySelector<HTMLInputElement>('input[type=search]')!
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      setValue.call(box, todo.type)
      box.dispatchEvent(new Event('input', { bubbles: true }))
    }
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)))
    return performance.now() - start
  }, action)
}

for (const [path, column, typed] of [
  ['/organizations', 'Industry', 'organization 09'],
  ['/contacts', 'Email', 'contact 09'],
  ['/deals', 'Value', 'deal 09'],
]) {
  test(`${path}: searching, sorting and filtering respond within 200 ms`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByText('of 1000')).toBeVisible()
    expect(await timed(page, { click: column }), 'sorting').toBeLessThan(200)
    expect(await timed(page, { type: typed }), 'searching').toBeLessThan(200)
    await expect(page.getByText('of 100', { exact: false })).toBeVisible()
    expect(await timed(page, { type: '' }), 'clearing the search').toBeLessThan(200)
    if (path === '/contacts') {
      expect(await timed(page, { click: 'Customer' }), 'filtering').toBeLessThan(200)
    }
  })
}

test('dragging stays smooth with 1,000 cards', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(page.locator(CARD)).toHaveCount(1000)
  const box = (await page.locator(CARD).first().boundingBox())!
  await page.mouse.move(box.x + 60, box.y + 40)
  await page.mouse.down()
  await page.mouse.move(box.x + 60, box.y + 55, { steps: 5 })
  await page.waitForTimeout(300)
  await page.evaluate(() => {
    const slow: number[] = []
    Object.assign(window, { slow })
    new PerformanceObserver((list) =>
      slow.push(...list.getEntries().map((entry) => entry.duration)),
    ).observe({ type: 'longtask' })
  })
  for (let step = 1; step <= 60; step += 1) {
    await page.mouse.move(box.x + 60 + step * 10, box.y + 55 + (step % 30) * 10)
    await page.waitForTimeout(16)
  }
  const slow = await page.evaluate(() => (window as unknown as { slow: number[] }).slow)
  await page.mouse.up()
  // A task over 100 ms while the card is moving would be seen as a stutter
  expect(slow.filter((duration) => duration > 100)).toEqual([])
})
