import { test as base, expect } from '@playwright/test'

type Options = {
  // Console errors a test causes on purpose. One pattern, as Playwright misreads a list of two
  allowedError: RegExp | null
}

export const test = base.extend<Options>({
  allowedError: [null, { option: true }],
  page: async ({ page, allowedError }, use) => {
    const errors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    page.on('pageerror', (error) => errors.push(error.message))
    await use(page)
    const unexpected = errors.filter((error) => !allowedError?.test(error))
    expect(unexpected, 'errors in the browser console').toEqual([])
  },
})

export { expect }
