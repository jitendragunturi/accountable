import type { ReactNode } from 'react'
import { Button } from './ui/button'

export const Panel = ({ children }: { children: ReactNode }) => (
  <div className="shadow-panel rounded-2xl bg-white">{children}</div>
)

const Message = ({ children }: { children: ReactNode }) => (
  <div className="text-quiet grid justify-items-center gap-3 px-6 py-16 text-center">
    {children}
  </div>
)

export const Loading = () => (
  <Message>
    <p role="status">Loading</p>
  </Message>
)

export const LoadError = ({ what, onRetry }: { what: string; onRetry: () => void }) => (
  <Message>
    <p role="alert">Couldn't load {what}</p>
    <Button variant="secondary" onClick={onRetry}>
      Try again
    </Button>
  </Message>
)

export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <Message>
    <p className="text-ink font-semibold">{title}</p>
    {children}
  </Message>
)

export const PageHeader = ({ title, action }: { title: string; action?: ReactNode }) => (
  <header className="mb-[18px] flex min-h-10 items-center justify-between">
    <h1 className="text-[32px] font-bold tracking-[-0.04em]">{title}</h1>
    {action}
  </header>
)
