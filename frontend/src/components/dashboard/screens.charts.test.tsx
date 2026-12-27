import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { Dashboard } from '@/lib/types'
import { fakeApi, renderAt } from '../../testing'
import { DealsWonChart, FunnelFigure, RevenueChart } from './charts'

const WIDTH = 600
const HEIGHT = 300

// Recharts draws nothing until it knows how big it is
beforeEach(() => {
  fakeApi({})
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(WIDTH)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(HEIGHT)
  // Only the chart itself: the text Recharts measures must stay small, or axis labels get dropped
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const chart = this.matches('.recharts-wrapper')
    return DOMRect.fromRect(chart ? { width: WIDTH, height: HEIGHT } : {})
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const months = [
  { month: '2026-11', revenue: 31_500, count: 1 },
  { month: '2026-12', revenue: 48_000, count: 0 },
]

/** The text written on the drawing itself, leaving out the list for screen readers */
const drawn = (container: HTMLElement) =>
  [...container.querySelectorAll('svg text')].map((text) => text.textContent)

function pointAt(container: HTMLElement, x: number, y = HEIGHT / 2) {
  const chart = container.querySelector('.recharts-wrapper')!
  fireEvent.mouseEnter(chart, { clientX: x, clientY: y })
  fireEvent.mouseMove(chart, { clientX: x, clientY: y })
}

const sees = (text: string) => waitFor(() => expect(document.body.textContent).toContain(text))

describe('revenue by month', () => {
  test('has months, short money on the axis, and this month labelled', async () => {
    const { container } = renderAt(<RevenueChart months={months} />)
    await waitFor(() =>
      expect(drawn(container)).toEqual(
        expect.arrayContaining(['Nov', 'Dec', '$0', '$40K', '$48,000']),
      ),
    )
    expect(drawn(container)).not.toContain('$31,500')
  })

  test('hovering names the month and its figure, and says when it is not over', async () => {
    const { container } = renderAt(<RevenueChart months={months} />)
    pointAt(container, 100)
    await sees('Nov 2026 $31,500')
    pointAt(container, WIDTH - 40)
    await sees('Dec 2026 so far $48,000')
  })
})

describe('deals won by month', () => {
  test('labels the bars that have something', async () => {
    const { container } = renderAt(<DealsWonChart months={months} />)
    await waitFor(() =>
      expect(drawn(container)).toEqual(expect.arrayContaining(['Nov', 'Dec', '1'])),
    )
    // The month with nothing won has no label beyond the axis's own zero
    expect(drawn(container).filter((text) => text === '0')).toHaveLength(1)
  })

  test('hovering names the month and its number of deals', async () => {
    const { container } = renderAt(<DealsWonChart months={months} />)
    pointAt(container, 100)
    await sees('Nov 2026 1 deal')
    pointAt(container, WIDTH - 40)
    await sees('Dec 2026 so far 0 deals')
  })
})

const funnel: Dashboard['funnel'] = [
  { stage: 'New', count: 12, value: 300_000 },
  { stage: 'Won', count: 1, value: 48_000 },
]

describe('the sales funnel', () => {
  test('gives each stage its value, how many reached it and a way to the pipeline', async () => {
    const { user, router } = renderAt(<FunnelFigure funnel={funnel} />)
    expect(screen.getByTitle('12 deals reached New').textContent).toBe('$300,000')
    expect(screen.getByTitle('1 deal reached Won').textContent).toBe('$48,000')
    await user.click(screen.getByRole('link', { name: 'Won' }))
    expect(router.state.location.pathname).toBe('/pipeline')
  })

  test('hovering over a slice says how many deals reached it', async () => {
    const { container } = renderAt(<FunnelFigure funnel={funnel} />)
    const slices = container.querySelectorAll('.recharts-funnel-trapezoid')
    expect(slices).toHaveLength(2)
    fireEvent.mouseEnter(slices[0])
    await sees('12 deals reached New')
  })

  test('draws nothing when there is no value, but still lists the stages', () => {
    const empty = funnel.map((level) => ({ ...level, count: 0, value: 0 }))
    const { container } = renderAt(<FunnelFigure funnel={empty} />)
    expect(container.querySelector('svg')).toBeNull()
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['New', 'Won'])
  })
})
