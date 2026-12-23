import { test as base, expect } from '@playwright/test'

type Fixtures = {
  // Patterns for console errors a test causes on purpose
  allowedErrors: RegExp[]
}

export const test = base.extend<Fixtures>({
  allowedErrors: async ({}, use) => {
    await use([])
  },
  page: async ({ page, allowedErrors }, use) => {
    const errors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    page.on('pageerror', (error) => errors.push(error.message))
    await use(page)
    const unexpected = errors.filter((error) => !allowedErrors.some((pattern) => pattern.test(error)))
    expect(unexpected, 'errors in the browser console').toEqual([])
  },
})

export { expect }
