import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { renderAt } from '@/testing'
import { NotFound } from './NotFound'

test('says there is no page here and offers the way to the dashboard', async () => {
  const { user, router } = renderAt(<NotFound />, { path: '/nowhere' })

  expect(screen.getByRole('heading', { level: 1, name: 'Not found' })).toBeTruthy()
  expect(screen.getByText("There's no page at this address")).toBeTruthy()
  await user.click(screen.getByRole('link', { name: 'Go to the dashboard' }))

  expect(router.state.location.pathname).toBe('/')
})
