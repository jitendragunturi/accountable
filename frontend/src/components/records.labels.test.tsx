import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { STAGES } from '@/lib/stages'
import { Badge, StageLabel, StatusLabel } from './labels'

// Colour is never the only signal, so the name has to be there
test.each(STAGES)('the %s stage is shown by name', (stage) => {
  render(<StageLabel stage={stage} />)

  expect(screen.getByText(stage)).toBeTruthy()
})

test.each(['Lead', 'Qualified', 'Customer'] as const)(
  'the %s status is shown by name',
  (status) => {
    render(<StatusLabel status={status} />)

    expect(screen.getByText(status)).toBeTruthy()
  },
)

test('a badge shows its words', () => {
  render(<Badge>Late</Badge>)

  expect(screen.getByText('Late')).toBeTruthy()
})
