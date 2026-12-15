import type { CrmLead, PriorityId, StageId } from '../../shared/crm'

export type DeskPatch = {
  id: string
  status: StageId | string
  notes: string | null
  followUpOn: string | null
  priority: PriorityId
  owner: string | null
}

async function readBody(response: Response): Promise<{ error?: string; missing?: string[] }> {
  try {
    return (await response.json()) as { error?: string; missing?: string[] }
  } catch {
    return {}
  }
}

function failure(body: { error?: string; missing?: string[] }, fallback: string): string {
  if (body.missing?.length) {
    return `${body.error ?? fallback} Missing ${body.missing.join(', ')} on the server.`
  }
  return body.error || fallback
}

export class DeskSignedOut extends Error {
  constructor() {
    super('Sign in to open the desk.')
    this.name = 'DeskSignedOut'
  }
}

function refuse(response: Response, body: { error?: string; missing?: string[] }, fallback: string): Error {
  if (response.status === 401) return new DeskSignedOut()
  if (!body.error && response.status >= 500) {
    return new Error('The desk API is not responding. Start it, then try again.')
  }
  return new Error(failure(body, fallback))
}

export async function signIn(email: string, password: string): Promise<void> {
  const response = await fetch('/api/crm/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const body = await readBody(response)
  if (!response.ok) throw refuse(response, body, 'Those details do not match.')
}

export async function signOut(): Promise<void> {
  await fetch('/api/crm/session', { method: 'DELETE' })
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const response = await fetch('/api/crm/session', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword, newPassword }),
  })
  const body = await readBody(response)
  if (!response.ok) throw refuse(response, body, 'The password did not change.')
}

export async function fetchLeads(): Promise<CrmLead[]> {
  const response = await fetch('/api/crm')
  const body = await readBody(response)
  if (!response.ok) throw refuse(response, body, 'The desk could not load enquiries.')
  const leads = (body as { leads?: CrmLead[] }).leads
  return Array.isArray(leads) ? leads : []
}

export async function openLead(id: string): Promise<CrmLead> {
  const response = await fetch('/api/crm/open', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id }),
  })
  const body = await readBody(response)
  if (!response.ok) throw refuse(response, body, 'The enquiry did not open.')
  const lead = (body as { lead?: CrmLead }).lead
  if (!lead) throw new Error('The enquiry did not open.')
  return lead
}

export async function saveLead(patch: DeskPatch): Promise<CrmLead> {
  const response = await fetch('/api/crm', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
  const body = await readBody(response)
  if (!response.ok) throw refuse(response, body, 'The enquiry did not save.')
  const lead = (body as { lead?: CrmLead }).lead
  if (!lead) throw new Error('The enquiry did not save.')
  return lead
}
