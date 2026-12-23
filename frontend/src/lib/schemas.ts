// The same rules the backend applies, so mistakes show up before saving
import { z } from 'zod'
import { localDate } from './format'
import { isOpen, STAGES } from './stages'

const name = z.string().trim().min(1, 'Enter a name')

export const organizationSchema = z.object({
  name,
  website: z.string(),
  industry: z.string(),
  notes: z.string(),
})
export type OrganizationValues = z.infer<typeof organizationSchema>

export const contactSchema = z.object({
  name,
  email: z
    .string()
    .trim()
    .refine(
      (email) => email === '' || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email),
      'Enter an email address such as name@example.com',
    ),
  phone: z.string(),
  job_title: z.string(),
  organization_id: z.string(),
  status: z.enum(['Lead', 'Qualified', 'Customer']),
})
export type ContactValues = z.infer<typeof contactSchema>

/** `$12,500` and `12500` both mean twelve and a half thousand dollars */
export const dollarDigits = (text: string) => text.replace(/[$,\s]/g, '')

export function dealSchema(needsOrganization: boolean) {
  return z
    .object({
      name,
      organization_id: z
        .string()
        .refine((id) => !needsOrganization || id !== '', 'Choose an organization'),
      contact_id: z.string(),
      stage: z.enum(STAGES),
      value: z
        .string()
        .refine(
          (value) => /^\d{1,12}$/.test(dollarDigits(value)),
          'Enter a whole number of dollars, 0 or more',
        ),
      probability: z
        .string()
        .trim()
        .refine(
          (text) => /^\d{1,3}$/.test(text) && Number(text) <= 100,
          'Enter a whole number from 0 to 100',
        ),
      close_date: z.string(),
    })
    .superRefine((deal, context) => {
      if (isOpen(deal.stage)) return
      const problem = !deal.close_date
        ? 'Enter the close date'
        : deal.close_date > localDate()
          ? "A closed deal's close date can't be in the future"
          : null
      if (problem) context.addIssue({ code: 'custom', path: ['close_date'], message: problem })
    })
}
export type DealValues = z.infer<ReturnType<typeof dealSchema>>

export const activitySchema = z.object({
  type: z.enum(['Note', 'Call', 'Email']),
  description: z.string().trim().min(1, 'Enter a description'),
  happened_at: z
    .string()
    .min(1, 'Enter a date and time')
    .refine(
      (moment) => new Date(moment).getTime() <= Date.now() + 60_000,
      "Enter a time that isn't in the future",
    ),
  follow_up_date: z.string(),
  done: z.boolean(),
})
export type ActivityValues = z.infer<typeof activitySchema>
