import { useRef } from 'react'

/**
 * Puts keyboard focus back where it was when a dialog closes. Radix does this only for
 * dialogs opened by their own trigger button, and ours are opened from many places.
 */
export function useReturnFocus() {
  const opener = useRef<HTMLElement | null>(null)
  return {
    // Runs before focus moves into the dialog
    onOpenAutoFocus: () => {
      opener.current = document.activeElement as HTMLElement | null
    },
    onCloseAutoFocus: (event: Event) => {
      if (!opener.current?.isConnected) return
      event.preventDefault()
      opener.current.focus()
    },
  }
}
