import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useState, type FormEventHandler, type ReactNode } from 'react'
import { useBlocker } from 'react-router'
import { useReturnFocus } from '@/lib/useReturnFocus'
import { ConfirmDialog } from './ConfirmDialog'
import { Button } from './ui/button'

type Props = {
  title: string
  submit: string
  dirty: boolean
  busy: boolean
  onSubmit: FormEventHandler<HTMLFormElement>
  onClose: () => void
  children: ReactNode
}

/** Slides in from the right, so the page stays in view. */
export function FormPanel({ title, submit, dirty, busy, onSubmit, onClose, children }: Props) {
  const [asking, setAsking] = useState(false)
  const focus = useReturnFocus()
  const close = () => (dirty ? setAsking(true) : onClose())
  // The Back button would otherwise throw away what was typed
  const leaving = useBlocker(dirty)

  return (
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="bg-ink/30 fixed inset-0 z-40" />
        <Dialog.Content
          aria-describedby={undefined}
          {...focus}
          className="shadow-lift animate-slide-in fixed inset-y-0 right-0 z-40 flex w-[440px] flex-col rounded-l-2xl bg-white"
        >
          <div className="flex items-center justify-between px-6 pt-5 pb-3">
            <Dialog.Title className="text-xl font-bold tracking-[-0.02em]">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close">
                <X size={18} aria-hidden />
              </Button>
            </Dialog.Close>
          </div>
          <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="grid flex-1 content-start gap-4 overflow-y-auto px-6 py-2">
              {children}
            </div>
            <div className="flex justify-end gap-2 px-6 py-4">
              <Button variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {submit}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
      <ConfirmDialog
        open={asking || leaving.state === 'blocked'}
        title="Discard your changes?"
        confirm="Discard"
        cancel="Keep editing"
        onConfirm={() => {
          onClose()
          leaving.proceed?.()
        }}
        onCancel={() => {
          setAsking(false)
          leaving.reset?.()
        }}
      >
        <p>What you've typed hasn't been saved.</p>
      </ConfirmDialog>
    </Dialog.Root>
  )
}
