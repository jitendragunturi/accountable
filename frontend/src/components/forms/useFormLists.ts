import { useEffect } from 'react'
import { toast } from 'sonner'

/** Closes a form whose lists couldn't be loaded, and says why */
export function useCloseIfFailed(failed: boolean, onClose: () => void) {
  useEffect(() => {
    if (!failed) return
    toast.error("Couldn't open the form. Try again", { id: 'form-lists' })
    onClose()
  }, [failed, onClose])
}
