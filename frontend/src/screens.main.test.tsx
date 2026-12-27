import { screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { fakeApi } from './testing'

test('starts the app in the page', async () => {
  fakeApi({ 'GET /dashboard': () => new Promise(() => {}) })
  const root = document.body.appendChild(document.createElement('div'))
  root.id = 'root'
  await import('./main')
  expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeTruthy()
  expect(root.textContent).toContain('Every customer, in one place')
  root.remove()
  vi.unstubAllGlobals()
})
