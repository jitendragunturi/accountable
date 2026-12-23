import { toast } from 'sonner'
import { useChange } from '@/lib/queries'
import { ConfirmDialog } from './ConfirmDialog'

type Props = {
  /** Null when nothing is being deleted */
  target: { path: string; name: string; consequences: string[]; kind: string } | null
  onClose: () => void
  onDeleted?: () => void
}

export function DeleteDialog({ target, onClose, onDeleted }: Props) {
  const change = useChange()

  function remove() {
    if (!target) return
    change.mutate(
      { path: target.path, method: 'DELETE' },
      {
        onSuccess: () => {
          toast(`${target.kind} deleted`)
          onClose()
          onDeleted?.()
        },
        onError: () => toast.error("Couldn't delete. Try again"),
      },
    )
  }

  return (
    <ConfirmDialog
      open={target !== null}
      title={`Delete ${target?.name}?`}
      confirm="Delete"
      busy={change.isPending}
      onConfirm={remove}
      onCancel={onClose}
    >
      {target?.consequences.length ? (
        target.consequences.map((line) => <p key={line}>{line}</p>)
      ) : (
        <p>Nothing else is linked to it.</p>
      )}
    </ConfirmDialog>
  )
}
