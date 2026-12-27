import { Pencil, Trash2 } from 'lucide-react'
import { Button } from './ui/button'

export function RowActions(props: { name: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex justify-end gap-1">
      <Button
        variant="ghost"
        size="icon"
        title="Edit"
        aria-label={`Edit ${props.name}`}
        onClick={props.onEdit}
      >
        <Pencil size={16} aria-hidden />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        title="Delete"
        aria-label={`Delete ${props.name}`}
        onClick={props.onDelete}
      >
        <Trash2 size={16} aria-hidden />
      </Button>
    </div>
  )
}
