import { screen, waitFor } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, expect, test, vi } from 'vitest'
import { failure, fakeApi, renderAt } from '@/testing'
import type { Organization } from '@/lib/types'
import { OrganizationForm } from './OrganizationForm'

const acme: Organization = {
  id: 4,
  created_at: '2026-01-05T09:00:00',
  updated_at: '2026-01-05T09:00:00',
  name: 'Acme',
  website: 'https://acme.example.com',
  industry: 'Retail',
  notes: 'Pays promptly',
  contact_count: 0,
  deal_count: 0,
  open_deal_count: 0,
  open_value: 0,
}

afterEach(() => {
  vi.unstubAllGlobals()
  // Messages outlive the page that showed them
  toast.dismiss()
})

function open(organization?: Organization, replies: Record<string, unknown> = {}) {
  const sent = fakeApi(replies)
  const onClose = vi.fn()
  const { user } = renderAt(
    <OrganizationForm
      organization={organization}
      industries={['Energy', 'Retail']}
      onClose={onClose}
    />,
  )
  const save = () =>
    user.click(
      screen.getByRole('button', { name: organization ? 'Save changes' : 'Add organization' }),
    )
  return { sent, onClose, user, save }
}

const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label)

test('suggests industries already used and accepts a new one', async () => {
  const { sent, save, user } = open(undefined, { 'POST /organizations': {} })
  const suggested = Array.from(field('Industry').list?.options ?? [], (option) => option.value)
  expect(suggested).toEqual(['Energy', 'Retail'])

  await user.type(field('Name'), 'Borealis')
  await user.type(field('Industry'), 'Shipping')
  await save()
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]).toMatchObject({ body: { industry: 'Shipping' } })
})

test('saves a new organization and says so', async () => {
  const { sent, save, user, onClose } = open(undefined, { 'POST /organizations': {} })
  expect(screen.getByRole('dialog', { name: 'Add organization' })).toBeTruthy()
  await user.type(field('Name'), ' Borealis ')
  await user.type(field('Website'), 'borealis.example.com')
  await user.type(field('Notes'), 'Met at the show')
  await save()
  expect(await screen.findByText('Organization added')).toBeTruthy()
  expect(sent).toEqual([
    {
      method: 'POST',
      path: '/organizations',
      body: {
        name: 'Borealis',
        website: 'borealis.example.com',
        industry: '',
        notes: 'Met at the show',
      },
    },
  ])
  expect(onClose).toHaveBeenCalled()
})

test('shows the organization being edited and saves changes to it', async () => {
  const { sent, save, user, onClose } = open(acme, { 'PATCH /organizations/4': {} })
  expect(screen.getByRole('dialog', { name: 'Edit organization' })).toBeTruthy()
  expect(field('Name').value).toBe('Acme')
  expect(field('Website').value).toBe('https://acme.example.com')
  expect(field('Industry').value).toBe('Retail')
  expect(field('Notes').value).toBe('Pays promptly')

  await user.clear(field('Notes'))
  await save()
  expect(await screen.findByText('Organization saved')).toBeTruthy()
  expect(sent).toEqual([
    {
      method: 'PATCH',
      path: '/organizations/4',
      body: {
        name: 'Acme',
        website: 'https://acme.example.com',
        industry: 'Retail',
        notes: '',
      },
    },
  ])
  expect(onClose).toHaveBeenCalled()
})

test('leaves blank what an organization does not have', () => {
  open({ ...acme, website: null, industry: null, notes: null })
  expect(field('Website').value).toBe('')
  expect(field('Industry').value).toBe('')
  expect(field('Notes').value).toBe('')
})

test.each([
  ['the server fails', failure(500)],
  ['the record has gone', failure(404)],
  [
    'there is no connection',
    () => {
      throw new TypeError('Failed to fetch')
    },
  ],
])('stays open with what was typed when %s', async (_problem, reply) => {
  const { save, user, onClose } = open(undefined, { 'POST /organizations': reply })
  await user.type(field('Name'), 'Borealis')
  await save()
  expect(await screen.findByText("Couldn't save. Try again")).toBeTruthy()
  expect(field('Name').value).toBe('Borealis')
  expect(onClose).not.toHaveBeenCalled()
})

test("moves to the field the server's message is about", async () => {
  const problem = failure(422, [{ field: 'website', message: 'Check the website' }])
  const { save, user } = open(undefined, { 'POST /organizations': problem })
  await user.type(field('Name'), 'Borealis')
  await save()
  expect(await screen.findByText('Check the website')).toBeTruthy()
  await waitFor(() => expect(document.activeElement).toBe(field('Website')))
  expect(screen.queryByText("Couldn't save. Try again")).toBeNull()
})

test('cannot be submitted twice while saving', async () => {
  let finish = () => {}
  const reply = new Promise<object>((resolve) => (finish = () => resolve({})))
  const { sent, save, user, onClose } = open(undefined, { 'POST /organizations': () => reply })
  await user.type(field('Name'), 'Borealis')
  await save()
  await save()
  expect(sent).toHaveLength(1)
  finish()
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
})
