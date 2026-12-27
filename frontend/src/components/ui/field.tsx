import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

const control =
  'w-full rounded-[9px] border border-field bg-white px-3 text-[15px] text-ink aria-invalid:border-alert'

export const Input = ({ className, ...props }: ComponentProps<'input'>) => (
  <input className={cn(control, 'h-10', className)} {...props} />
)

export const Textarea = ({ className, ...props }: ComponentProps<'textarea'>) => (
  <textarea className={cn(control, 'min-h-24 py-2', className)} {...props} />
)

export const NativeSelect = ({ className, ...props }: ComponentProps<'select'>) => (
  <select className={cn(control, 'h-10', className)} {...props} />
)

type FieldProps = {
  label: string
  error?: string
  hint?: string
  children: (control: {
    id: string
    'aria-invalid': boolean
    'aria-describedby'?: string
  }) => ReactNode
}

/** A label, a control and, beside the field, how to fix what's wrong with it. */
export function Field({ label, error, hint, children }: FieldProps) {
  const id = useId()
  const note = error ?? hint
  return (
    <div className="grid content-start gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children({
        id,
        'aria-invalid': !!error,
        'aria-describedby': note ? `${id}-note` : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className={cn('text-[13px]', error ? 'text-alert' : 'text-quiet')}>
          {note}
        </p>
      )}
    </div>
  )
}
