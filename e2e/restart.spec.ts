import { join } from 'node:path'
import { reset, startApp, stopApp } from './app.ts'
import { root } from './env.ts'
import { expect, test } from './fixtures.ts'

test('changes are still there after stopping and starting the app', async ({ page }) => {
  const settings = {
    ACCOUNTABLE_DB: join(root, 'e2e', 'tmp', 'restart.db'),
    ACCOUNTABLE_API_PORT: '8101',
    ACCOUNTABLE_WEB_PORT: '5274',
  }
  const address = `http://127.0.0.1:${settings.ACCOUNTABLE_WEB_PORT}/organizations`
  reset([], settings.ACCOUNTABLE_DB)

  let app = await startApp(settings)
  try {
    await page.goto(address)
    await page.getByRole('button', { name: 'Add organization' }).click()
    await page.getByRole('dialog').getByLabel('Name').fill('Kept After Restart')
    await page.getByRole('dialog').getByRole('button', { name: 'Add organization' }).click()
    await expect(page.getByRole('link', { name: 'Kept After Restart' })).toBeVisible()
    await page.goto('about:blank')

    await stopApp(app)
    // Starting again on the same ports also shows both servers stopped
    app = await startApp(settings)
    await page.goto(address)
    await expect(page.getByRole('link', { name: 'Kept After Restart' })).toBeVisible()
  } finally {
    await stopApp(app)
  }
})
