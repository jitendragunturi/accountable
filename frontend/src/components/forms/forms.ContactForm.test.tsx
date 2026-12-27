import { screen, waitFor, within } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, expect, test, vi } from 'vitest'
import { failure, fakeApi, renderAt } from '@/testing'
import type { Contact } from '@/lib/types'
import { ContactForm } from './ContactForm'

const organizations = [
  { id: 1, name: 'Acme' },
  { id: 2, name: 'Borealis' },
]

const ann: Contact = {
  id: 5,
  created_at: '2026-01-05T09:00:00',
  updated_at: '2026-01-05T09:00:00',
  name: 'Ann Able',
  email: 'ann@example.com',
  phone: '555 0100',
  job_title: 'Buyer',
  status: 'Qualified',
  organization_id: 1,
  organization_name: 'Acme',
  deal_count: 0,
  activity_count: 0,
  open_follow_up_count: 0,
}

afterEach(() => {
  vi.unstubAllGlobals()
  // Messages outlive the page that showed them
  toast.dismiss()
})

type Props = Omit<Parameters<typeof ContactForm>[0], 'onClose'>

async function open(props: Props = {}, replies: Record<string, unknown> = {}) {
  const sent = fakeApi({ 'GET /organizations': organizations, ...replies })
  const onClose = vi.fn()
  const { user } = renderAt(<ContactForm {...props} onClose={onClose} />)
  await screen.findByRole('dialog')
  const save = () =>
    user.click(screen.getByRole('button', { name: props.contact ? 'Save changes' : 'Add contact' }))
  return { sent, onClose, user, save }
}

const shown = (label: string) => screen.getByLabelText<HTMLInputElement>(label).value
const selected = (label: string) =>
  screen.getByLabelText<HTMLSelectElement>(label).selectedOptions[0].textContent
const note = (label: string) => {
  const id = screen.getByLabelText(label).getAttribute('aria-describedby')
  return id ? document.getElementById(id)?.textContent : undefined
}
const changes = (sent: { method: string }[]) => sent.filter((request) => request.method !== 'GET')

test('closes and says why when the organizations cannot be loaded', async () => {
  fakeApi({ 'GET /organizations': failure(500) })
  const onClose = vi.fn()
  renderAt(<ContactForm onClose={onClose} />)
  expect(await screen.findByText("Couldn't open the form. Try again")).toBeTruthy()
  expect(onClose).toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('a new contact starts as a lead with no organization', async () => {
  await open()
  expect(screen.getByRole('dialog', { name: 'Add contact' })).toBeTruthy()
  expect(selected('Status')).toBe('Lead')
  expect(selected('Organization')).toBe('None')
  const offered = within(screen.getByLabelText('Organization')).getAllByRole('option')
  expect(offered.map((option) => option.textContent)).toEqual(['None', 'Acme', 'Borealis'])
})

test('saves a new contact with what was typed', async () => {
  const { sent, save, user, onClose } = await open({}, { 'POST /contacts': {} })
  await user.type(screen.getByLabelText('Name'), '  Ben Bright ')
  await user.type(screen.getByLabelText('Email'), ' ben@example.com ')
  await user.type(screen.getByLabelText('Phone'), '555 0199')
  await user.type(screen.getByLabelText('Job title'), 'Director')
  await user.selectOptions(screen.getByLabelText('Organization'), 'Borealis')
  await user.selectOptions(screen.getByLabelText('Status'), 'Customer')
  await save()
  expect(await screen.findByText('Contact added')).toBeTruthy()
  expect(changes(sent)).toEqual([
    {
      method: 'POST',
      path: '/contacts',
      body: {
        name: 'Ben Bright',
        email: 'ben@example.com',
        phone: '555 0199',
        job_title: 'Director',
        organization_id: 2,
        status: 'Customer',
      },
    },
  ])
  expect(onClose).toHaveBeenCalled()
})

test('fills in the organization when adding from its page', async () => {
  const { sent, save, user } = await open({ organizationId: 2 }, { 'POST /contacts': {} })
  expect(selected('Organization')).toBe('Borealis')
  await user.type(screen.getByLabelText('Name'), 'Ben')
  await save()
  await waitFor(() => expect(changes(sent)).toHaveLength(1))
  expect(changes(sent)[0]).toMatchObject({ body: { organization_id: 2, email: '' } })
})

test.each(['ben', 'ben@example', 'ben bright@example.com'])(
  'says how to fix the email address %s',
  async (email) => {
    const { sent, save, user } = await open()
    await user.type(screen.getByLabelText('Email'), email)
    await save()
    expect(note('Email')).toBe('Enter an email address such as name@example.com')
    expect(note('Name')).toBe('Enter a name')
    expect(changes(sent)).toEqual([])
  },
)

test('shows the contact being edited and saves changes to it', async () => {
  const { sent, save, user, onClose } = await open({ contact: ann }, { 'PATCH /contacts/5': {} })
  expect(screen.getByRole('dialog', { name: 'Edit contact' })).toBeTruthy()
  expect(shown('Name')).toBe('Ann Able')
  expect(shown('Email')).toBe('ann@example.com')
  expect(shown('Phone')).toBe('555 0100')
  expect(shown('Job title')).toBe('Buyer')
  expect(selected('Organization')).toBe('Acme')
  expect(selected('Status')).toBe('Qualified')

  await user.selectOptions(screen.getByLabelText('Organization'), 'None')
  await save()
  expect(await screen.findByText('Contact saved')).toBeTruthy()
  expect(changes(sent)).toEqual([
    {
      method: 'PATCH',
      path: '/contacts/5',
      body: {
        name: 'Ann Able',
        email: 'ann@example.com',
        phone: '555 0100',
        job_title: 'Buyer',
        organization_id: null,
        status: 'Qualified',
      },
    },
  ])
  expect(onClose).toHaveBeenCalled()
})

test('leaves blank what a contact does not have', async () => {
  const bare: Contact = {
    ...ann,
    email: null,
    phone: null,
    job_title: null,
    organization_id: null,
  }
  await open({ contact: bare, organizationId: 2 })
  expect(shown('Email')).toBe('')
  expect(shown('Phone')).toBe('')
  expect(shown('Job title')).toBe('')
  expect(selected('Organization')).toBe('None')
})
