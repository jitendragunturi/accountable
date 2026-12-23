import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = join(dirname(fileURLToPath(import.meta.url)), '..')

// Ports and a database of their own, so tests never touch a running app or your data
export const apiPort = 8100
export const webPort = 5273
export const database = join(root, 'e2e', 'tmp', 'e2e.db')

if (resolve(database) === resolve(root, 'data', 'accountable.db')) {
  throw new Error('The end-to-end tests must not use the real database')
}

export const env = {
  ACCOUNTABLE_DB: database,
  ACCOUNTABLE_TESTING: '1',
  ACCOUNTABLE_API_PORT: String(apiPort),
  ACCOUNTABLE_WEB_PORT: String(webPort),
}
