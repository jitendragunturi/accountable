import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import { Sidebar } from './Sidebar'

test('shows the five sections', () => {
  render(
    <MemoryRouter>
      <Sidebar />
    </MemoryRouter>,
  )
  const links = within(screen.getByRole('navigation', { name: 'Sections' })).getAllByRole('link')
  expect(links.map((link) => link.textContent)).toEqual([
    'Dashboard',
    'Organizations',
    'Contacts',
    'Deals',
    'Pipeline',
  ])
})
