import type { CrmLead, PriorityId, StageId } from '../../shared/crm'

export type DeskPatch = {
  id: string
  status: StageId | string
  notes: string | null
  followUpOn: string | null
  priority: PriorityId
  owner: string | null
}

export type DeskRole = 'admin' | 'desk'

export type DeskSession = {
  email: string
  role: DeskRole
  mustChangePassword: boolean
  name: string
  designation: string
}

async function readBody(response: Response): Promise<{ error?: string; missing?: string[]; code?: string }> {
  try {
    return (await response.json()) as { error?: string; missing?: string[]; code?: string }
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

export class DeskMustChangePassword extends Error {
  constructor() {
    super('Choose a new password before using the desk.')
    this.name = 'DeskMustChangePassword'
  }
}

function refuse(response: Response, body: { error?: string; missing?: string[]; code?: string }, fallback: string): Error {
  if (response.status === 401) return new DeskSignedOut()
  if (body.code === 'must_change_password') return new DeskMustChangePassword()
  if (!body.error && response.status >= 500) {
    return new Error('The desk API is not responding. Start it, then try again.')
  }
  return new Error(failure(body, fallback))
}

function sessionFrom(body: { error?: string; missing?: string[]; code?: string }): DeskSession | null {
  const record = body as Partial<DeskSession>
  if ((record.role !== 'admin' && record.role !== 'desk') || typeof record.email !== 'string') return null
  return {
    email: record.email,
    role: record.role,
    mustChangePassword: record.mustChangePassword === true,
    name: typeof record.name === 'string' ? record.name : '',
    designation: typeof record.designation === 'string' ? record.designation : '',
  }
}

export async function signIn(email: string, password: string): Promise<DeskSession> {
  const response = await fetch('/api/crm/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const body = await readBody(response)
  if (!response.ok) throw refuse(response, body, 'Those details do not match.')
  const session = sessionFrom(body)
  if (!session) throw new Error('The desk could not open the session.')
  return session
}

export async function fetchSession(): Promise<DeskSession> {
  const response = await fetch('/api/crm/session')
  const body = await readBody(response)
  if (!response.ok) throw refuse(response, body, 'Sign in to open the desk.')
  const session = sessionFrom(body)
  if (!session) throw new Error('The desk could not open the session.')
  return session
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
