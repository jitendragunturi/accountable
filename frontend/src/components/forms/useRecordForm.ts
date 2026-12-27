import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, type DefaultValues, type FieldValues, type Path } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { ApiError, type Problem } from '@/lib/api'
import { useChange } from '@/lib/queries'

type Options<T extends FieldValues> = {
  schema: z.ZodType<T, T>
  values: DefaultValues<T>
  /** The path to add to, such as `/organizations` */
  collection: string
  id?: number
  saved: string
  onDone: () => void
  /** Turns what was typed into what the API takes, when they differ */
  toBody?: (values: T) => unknown
}

/** Checks a form, saves it, and shows the server's messages. */
export function useRecordForm<T extends FieldValues>(options: Options<T>) {
  const change = useChange()
  const form = useForm<T>({ resolver: zodResolver(options.schema), defaultValues: options.values })

  // Beside its field, or in a message of its own when the form has no such field
  function showProblem({ field, message }: Problem) {
    if (Object.hasOwn(options.values, field)) {
      form.setError(field as Path<T>, { message }, { shouldFocus: true })
    } else {
      toast.error(message)
    }
  }

  const submit = form.handleSubmit(async (values) => {
    const body = options.toBody ? options.toBody(values) : values
    try {
      await change.mutateAsync(
        options.id === undefined
          ? { path: options.collection, method: 'POST', body }
          : { path: `${options.collection}/${options.id}`, method: 'PATCH', body },
      )
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        error.problems.forEach(showProblem)
      } else {
        toast.error("Couldn't save. Try again")
      }
      return
    }
    toast(options.saved)
    options.onDone()
  })

  return {
    form,
    panel: { dirty: form.formState.isDirty, busy: form.formState.isSubmitting, onSubmit: submit },
  }
}
