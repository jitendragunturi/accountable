import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api'
import type {
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  Organization,
  OrganizationDetail,
  TimelineEntry,
} from './types'

export const useOrganizations = () =>
  useQuery({
    queryKey: ['organizations'],
    queryFn: () => api<Organization[]>('/organizations'),
  })

export const useContacts = () =>
  useQuery({ queryKey: ['contacts'], queryFn: () => api<Contact[]>('/contacts') })

export const useDeals = () =>
  useQuery({ queryKey: ['deals'], queryFn: () => api<Deal[]>('/deals') })

export const useOrganization = (id: number) =>
  useQuery({
    queryKey: ['organizations', id],
    queryFn: () => api<OrganizationDetail>(`/organizations/${id}`),
  })

export const useContact = (id: number) =>
  useQuery({ queryKey: ['contacts', id], queryFn: () => api<ContactDetail>(`/contacts/${id}`) })

export const useDeal = (id: number) =>
  useQuery({ queryKey: ['deals', id], queryFn: () => api<Deal>(`/deals/${id}`) })

export const useTimeline = (kind: 'contacts' | 'deals', id: number) =>
  useQuery({
    queryKey: ['timeline', kind, id],
    queryFn: () => api<TimelineEntry[]>(`/${kind}/${id}/timeline`),
  })

export const useDashboard = () =>
  useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/dashboard') })

type Change = { path: string; method: 'POST' | 'PATCH' | 'DELETE'; body?: unknown }

/** Saves or deletes, then reloads everything, as one change can show on many screens. */
export function useChange() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ path, method, body }: Change) => api(path, method, body),
    onSettled: (_data, error, { method, path }) => {
      const [, kind, id] = path.split('/')
      const gone = method === 'DELETE' && !error
      // Asking again for what was just deleted would only fail
      return client.invalidateQueries({
        predicate: ({ queryKey }) =>
          !(gone && queryKey.includes(kind) && queryKey.includes(Number(id))),
      })
    },
  })
}
