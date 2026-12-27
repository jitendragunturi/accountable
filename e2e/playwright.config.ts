import { defineConfig, devices } from '@playwright/test'
import { env, webPort } from './env.ts'

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  outputDir: '../test-results',
  // One database is shared, so tests run one at a time
  workers: 1,
  fullyParallel: false,
  // A stray `.only` would skip every other test and still pass
  forbidOnly: true,
  // CI also writes a report, which it uploads if the run fails
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never', outputFolder: '../playwright-report' }]]
    : [['list']],
  use: {
    ...devices['Desktop Chrome'],
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    baseURL: `http://127.0.0.1:${webPort}`,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node scripts/dev.mjs',
    cwd: '..',
    env,
    url: `http://127.0.0.1:${webPort}/api/health`,
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
