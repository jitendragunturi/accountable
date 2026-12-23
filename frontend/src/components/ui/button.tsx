import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

const button = cva(
  'inline-flex items-center justify-center gap-2 rounded-[9px] text-sm font-semibold disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-green text-ink hover:bg-green-hover',
        secondary: 'border border-field bg-white text-ink hover:bg-page',
        danger: 'bg-alert hover:bg-alert-hover text-white',
        ghost: 'text-quiet hover:bg-page hover:text-ink',
      },
      size: {
        normal: 'h-[42px] px-4 text-[15px]',
        small: 'h-8 px-3',
        icon: 'size-8',
      },
    },
    defaultVariants: { variant: 'primary', size: 'normal' },
  },
)

type Props = ComponentProps<'button'> & VariantProps<typeof button>

export function Button({ className, variant, size, type = 'button', ...props }: Props) {
  return <button type={type} className={cn(button({ variant, size }), className)} {...props} />
}
