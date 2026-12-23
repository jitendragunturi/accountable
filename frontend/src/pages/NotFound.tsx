import { Link } from 'react-router'
import { Empty, PageHeader, Panel } from '@/components/states'

export function NotFound() {
  return (
    <>
      <PageHeader title="Not found" />
      <Panel>
        <Empty title="There's no page at this address">
          <Link to="/" className="text-cerulean-ink hover:underline">
            Go to the dashboard
          </Link>
        </Empty>
      </Panel>
    </>
  )
}
