import { Check, ChevronDown } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { useState } from 'react'
import { STAGES, type Stage } from '@/lib/stages'
import { StageLabel } from './labels'

type Props = {
  stage: Stage
  busy: boolean
  onChange: (stage: Stage) => void
}

// The menu first puts focus on its top item, so this waits a tick and takes it from there.
// Otherwise pressing Enter twice would move the deal to New.
const focusCurrent = (item: HTMLElement | null) => {
  if (item) setTimeout(() => item.focus())
}

/** A menu, so that looking through the stages by keyboard saves nothing. */
export function StageMenu({ stage, busy, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const choose = (chosen: string) => chosen !== stage && onChange(chosen as Stage)

  return (
    <DropdownMenu.Root open={open} onOpenChange={(next) => setOpen(next && !busy)}>
      {/* Not `disabled` while saving, as that would take keyboard focus away */}
      <DropdownMenu.Trigger
        aria-label={`Stage: ${stage}`}
        aria-disabled={busy}
        className="border-field flex h-9 w-44 items-center justify-between gap-2 rounded-[9px] border bg-white px-3"
      >
        <StageLabel stage={stage} />
        <ChevronDown size={16} aria-hidden />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="shadow-lift z-30 w-44 rounded-xl bg-white p-1.5"
        >
          <DropdownMenu.RadioGroup value={stage} onValueChange={choose}>
            {STAGES.map((option) => (
              <DropdownMenu.RadioItem
                key={option}
                value={option}
                ref={option === stage ? focusCurrent : undefined}
                className="data-highlighted:bg-page flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5"
              >
                <StageLabel stage={option} />
                <DropdownMenu.ItemIndicator>
                  <Check size={16} aria-hidden />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
