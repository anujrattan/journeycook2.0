import type { CrmLead } from '../../shared/crm'
import { DeskMustChangePassword, DeskSignedOut } from './crmClient'

export async function openTrip(input: {
  id: string
  contactEmail: string
  title: string
  destination: string | null
}): Promise<CrmLead> {
  const response = await fetch('/api/crm/journey', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  let body: { error?: string; missing?: string[]; code?: string; lead?: CrmLead } = {}
  try {
    body = (await response.json()) as typeof body
  } catch {
    body = {}
  }
  if (response.status === 401) throw new DeskSignedOut()
  if (body.code === 'must_change_password') throw new DeskMustChangePassword()
  if (!response.ok || !body.lead) {
    if (body.missing?.length) throw new Error(`${body.error ?? 'The trip did not open.'} Missing ${body.missing.join(', ')}.`)
    throw new Error(body.error || 'The trip did not open.')
  }
  return body.lead
}
