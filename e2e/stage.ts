// The stage control on a deal's page
import type { Page } from '@playwright/test'

export const stageButton = (page: Page) => page.getByRole('button', { name: /^Stage/ })

export async function chooseStage(page: Page, stage: string) {
  await stageButton(page).click()
  await page.getByRole('menuitemradio', { name: stage }).click()
}
