import { act, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { renderAt } from '@/testing'
import { ConfirmDialog } from './ConfirmDialog'
import { FormPanel } from './FormPanel'

afterEach(() => vi.unstubAllGlobals())

/** A page with a button that opens a panel, which is dirty once something is typed */
function Page({ busy = false, onSubmit }: { busy?: boolean; onSubmit: () => void }) {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const close = () => {
    setOpen(false)
    setTyped('')
  }
  return (
    <>
      <button onClick={() => setOpen(true)}>Add thing</button>
      {open && (
        <FormPanel
          title="New thing"
          submit="Save thing"
          dirty={typed !== ''}
          busy={busy}
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit()
          }}
          onClose={close}
        >
          <input aria-label="Name" value={typed} onChange={(e) => setTyped(e.target.value)} />
        </FormPanel>
      )}
    </>
  )
}

async function openPanel(props: { busy?: boolean } = {}) {
  const onSubmit = vi.fn()
  const view = renderAt(<Page {...props} onSubmit={onSubmit} />, {
    path: '/things/:id',
    at: '/things/1',
  })
  // Somewhere for the Back button to go
  await act(() => view.router.navigate('/things/2'))
  await view.user.click(screen.getByRole('button', { name: 'Add thing' }))
  const press = (name: string) => view.user.click(screen.getByRole('button', { name }))
  const type = () => view.user.type(screen.getByRole('textbox', { name: 'Name' }), 'Widget')
  const back = () => act(() => view.router.navigate(-1))
  return { ...view, onSubmit, press, type, back }
}

const panel = () => screen.queryByRole('dialog', { name: 'New thing' })
const question = () => screen.queryByRole('alertdialog', { name: 'Discard your changes?' })

describe('form panel', () => {
  test('submits from its main button', async () => {
    const { press, onSubmit } = await openPanel()
    await press('Save thing')
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  test('cannot be submitted while busy', async () => {
    await openPanel({ busy: true })
    const submit = screen.getByRole<HTMLButtonElement>('button', { name: 'Save thing' })
    expect(submit.disabled).toBe(true)
  })

  test.each(['Cancel', 'Close'])('%s closes an untouched form at once', async (name) => {
    const { press } = await openPanel()
    await press(name)
    expect(panel()).toBeNull()
    expect(question()).toBeNull()
  })

  test.each(['Cancel', 'Close'])('%s asks before throwing changes away', async (name) => {
    const { press, type } = await openPanel()
    await type()
    await press(name)
    expect(question()?.textContent).toContain("What you've typed hasn't been saved.")
  })

  test('keeps what was typed on Keep editing', async () => {
    const { press, type, user } = await openPanel()
    await type()
    await user.keyboard('{Escape}')
    await press('Keep editing')
    expect(question()).toBeNull()
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' }).value).toBe('Widget')
  })

  test('closes on Discard and hands focus back', async () => {
    const { press, type } = await openPanel()
    await type()
    await press('Cancel')
    await press('Discard')
    expect(panel()).toBeNull()
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add thing' })),
    )
  })

  test('asks before the Back button leaves, and stays on Keep editing', async () => {
    const { press, type, back, router } = await openPanel()
    await type()
    await back()
    expect(question()).toBeTruthy()
    await press('Keep editing')
    expect(question()).toBeNull()
    expect(panel()).toBeTruthy()
    expect(router.state.location.pathname).toBe('/things/2')
  })

  test('closes and goes back on Discard', async () => {
    const { press, type, back, router } = await openPanel()
    await type()
    await back()
    await press('Discard')
    expect(panel()).toBeNull()
    expect(router.state.location.pathname).toBe('/things/1')
  })

  test('lets the Back button leave an untouched form', async () => {
    const { back, router } = await openPanel()
    await back()
    expect(question()).toBeNull()
    expect(router.state.location.pathname).toBe('/things/1')
  })
})

describe('confirm dialog', () => {
  function show(props: { busy?: boolean; cancel?: string } = {}) {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    const view = renderAt(
      <ConfirmDialog
        open
        title="Delete Acme?"
        confirm="Delete"
        onConfirm={onConfirm}
        onCancel={onCancel}
        {...props}
      >
        <p>Nothing else is linked to it.</p>
      </ConfirmDialog>,
    )
    const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
    return { ...view, onConfirm, onCancel, button }
  }

  test('says what will happen', () => {
    show()
    const dialog = screen.getByRole('alertdialog', {
      name: 'Delete Acme?',
      description: 'Nothing else is linked to it.',
    })
    expect(dialog).toBeTruthy()
  })

  test('confirms from its main button', async () => {
    const { user, button, onConfirm, onCancel } = show()
    await user.click(button('Delete'))
    expect(onConfirm).toHaveBeenCalled()
    expect(onCancel).not.toHaveBeenCalled()
  })

  test('cancels from its Cancel button and with Escape', async () => {
    const { user, button, onConfirm, onCancel } = show()
    await user.click(button('Cancel'))
    expect(onCancel).toHaveBeenCalledTimes(1)
    await user.keyboard('{Escape}')
    expect(onCancel).toHaveBeenCalledTimes(2)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  test('can name its cancel button, and cannot be confirmed twice while busy', () => {
    const { button } = show({ busy: true, cancel: 'Keep it' })
    expect(button('Keep it')).toBeTruthy()
    expect(button('Delete').disabled).toBe(true)
  })
})
