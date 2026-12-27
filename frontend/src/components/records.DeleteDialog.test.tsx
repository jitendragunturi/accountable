import { screen } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, expect, test, vi } from 'vitest'
import { failure, fakeApi, renderAt } from '@/testing'
import { DeleteDialog } from './DeleteDialog'

afterEach(() => {
  vi.unstubAllGlobals()
  // Sonner keeps showing a message to the next test's toaster until it's dismissed
  toast.dismiss()
})

const target = {
  path: '/deals/9',
  name: 'Spring order',
  kind: 'Deal',
  consequences: ['1 activity will be deleted.', "The deal's stage history will be deleted."],
}

function openDialog(shown: typeof target | null, reply?: unknown) {
  const sent = fakeApi({ 'DELETE /deals/9': reply })
  const onClose = vi.fn()
  const onDeleted = vi.fn()
  const view = renderAt(<DeleteDialog target={shown} onClose={onClose} onDeleted={onDeleted} />)
  return { ...view, sent, onClose, onDeleted }
}

const press = (name: string) => screen.getByRole('button', { name })

test('shows nothing when nothing is being deleted', () => {
  openDialog(null)

  expect(screen.queryByRole('alertdialog')).toBeNull()
})

test('names the record and says what will happen', () => {
  openDialog(target)

  expect(screen.getByRole('alertdialog', { name: 'Delete Spring order?' })).toBeTruthy()
  for (const line of target.consequences) expect(screen.getByText(line)).toBeTruthy()
  expect(screen.queryByText('Nothing else is linked to it.')).toBeNull()
})

test('says when nothing else is linked', () => {
  openDialog({ ...target, consequences: [] })

  expect(screen.getByText('Nothing else is linked to it.')).toBeTruthy()
})

test('deletes, says so and reports back', async () => {
  const { user, sent, onClose, onDeleted } = openDialog(target)

  await user.click(press('Delete'))

  expect(await screen.findByText('Deal deleted')).toBeTruthy()
  expect(sent).toEqual([{ method: 'DELETE', path: '/deals/9', body: undefined }])
  expect(onClose).toHaveBeenCalled()
  expect(onDeleted).toHaveBeenCalled()
})

test('cannot be sent twice while deleting', async () => {
  const { user, sent } = openDialog(target, () => new Promise(() => {}))

  await user.click(press('Delete'))
  await user.click(press('Delete'))

  expect(sent).toHaveLength(1)
})

test('stays open and says so when deleting fails', async () => {
  const { user, onClose, onDeleted } = openDialog(target, failure(500))

  await user.click(press('Delete'))

  expect(await screen.findByText("Couldn't delete. Try again")).toBeTruthy()
  expect(screen.getByRole('alertdialog')).toBeTruthy()
  expect(onClose).not.toHaveBeenCalled()
  expect(onDeleted).not.toHaveBeenCalled()
})

test.each(['the Cancel button', 'the Escape key'])('%s closes without deleting', async (way) => {
  const { user, sent, onClose } = openDialog(target)

  if (way === 'the Escape key') await user.keyboard('{Escape}')
  else await user.click(press('Cancel'))

  expect(onClose).toHaveBeenCalled()
  expect(sent).toEqual([])
})
