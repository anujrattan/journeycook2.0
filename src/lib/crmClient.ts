import type { CrmLead, PriorityId, StageId, TripBriefPatch } from '../../shared/crm'
import { DEFAULT_SETTINGS, type DeskRules } from '../../shared/settings'
import type { AccountTraveler, CustomerDocument, PortalContact } from '../../shared/travelerAccount'

export type { CustomerDocument, PortalContact }

export type DeskAssignee = {
  email: string
  name: string
  designation: string
  role: DeskRole
}

export type DeskCreate = {
  firstName: string
  lastName: string
  email: string | null
  phone: string | null
  whatsappSame: boolean
  company: string | null
  message: string | null
  ask: string | null
  notes: string | null
  followUpOn: string | null
  priority: PriorityId
  owner: string | null
  trip: TripBriefPatch
}

export type DeskPatch = {
  id: string
  status: StageId | string
  notes: string | null
  followUpOn: string | null
  priority: PriorityId
  owner: string | null
  outcomeReason?: string | null
  expectedUpdatedAt?: string
  firstName?: string
  lastName?: string
  email?: string | null
  phone?: string | null
  whatsappSame?: boolean
  company?: string | null
  message?: string | null
  ask?: string | null
  trip?: TripBriefPatch
}

export type DeskRole = 'admin' | 'desk'

export type DeskSession = {
  email: string
  /** The role the CRM is shown as. */
  role: DeskRole
  /** The role the person has. */
  ownRole: DeskRole
  mustChangePassword: boolean
  name: string
  designation: string
  /** Whose view an admin has open. Null in their own. */
  viewing: { name: string; email: string } | null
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
    super('Sign in to continue.')
    this.name = 'DeskSignedOut'
  }
}

export class DeskMustChangePassword extends Error {
  constructor() {
    super('Choose a new password to continue.')
    this.name = 'DeskMustChangePassword'
  }
}

export class DeskConflict extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DeskConflict'
  }
}

function refuse(response: Response, body: { error?: string; missing?: string[]; code?: string }, fallback: string): Error {
  if (response.status === 401) return new DeskSignedOut()
  if (body.code === 'must_change_password') return new DeskMustChangePassword()
  if (response.status === 409 && body.code === 'conflict') {
    return new DeskConflict(body.error || 'Someone else updated this record. Refresh to see the latest changes.')
  }
  if (!body.error && response.status >= 500) {
    return new Error('The server is not responding. Try again in a moment.')
  }
  return new Error(failure(body, fallback))
}

function sessionFrom(body: { error?: string; missing?: string[]; code?: string }): DeskSession | null {
  const record = body as Partial<DeskSession>
  if ((record.role !== 'admin' && record.role !== 'desk') || typeof record.email !== 'string') return null
  return {
    email: record.email,
    role: record.role,
    ownRole: record.ownRole === 'admin' ? 'admin' : record.role,
    mustChangePassword: record.mustChangePassword === true,
    name: typeof record.name === 'string' ? record.name : '',
    designation: typeof record.designation === 'string' ? record.designation : '',
    viewing: record.viewing ?? null,
  }
}

export async function signIn(email: string, password: string): Promise<DeskSession> {
  // The next person at this browser starts with their own role.
  setView(null)
  const response = await fetch('/api/crm/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const body = await readBody(response)
  // Here a 401 means the details are wrong, not that a session ended.
  if (response.status === 401) throw new Error(failure(body, 'Those details do not match.'))
  if (!response.ok) throw refuse(response, body, 'Those details do not match.')
  const session = sessionFrom(body)
  if (!session) throw new Error('You could not be signed in. Try again.')
  return session
}

export async function fetchSession(): Promise<DeskSession> {
  const response = await fetch('/api/crm/session')
  const body = await readBody(response)
  if (!response.ok) throw refuse(response, body, 'Sign in to continue.')
  const session = sessionFrom(body)
  if (!session) throw new Error('You could not be signed in. Try again.')
  return session
}

/** Shows the CRM as a team member sees it, or as yourself again. It starts afresh, so nothing loaded as an admin stays on screen. */
export function viewAs(member: string | null): void {
  setView(member)
  window.location.assign('/crm')
}

function setView(member: string | null): void {
  document.cookie = member ? `crm_view=${encodeURIComponent(member)}; path=/; SameSite=Lax` : 'crm_view=; path=/; Max-Age=0; SameSite=Lax'
}

export async function signOut(): Promise<void> {
  setView(null)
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

export async function fetchLeadsPage(): Promise<{ leads: CrmLead[]; truncated: boolean; accounts: PortalContact[]; rules: DeskRules }> {
  const response = await fetch('/api/crm')
  const body = await readBody(response)
  if (!response.ok) throw refuse(response, body, 'Your enquiries could not be loaded.')
  const typed = body as { leads?: CrmLead[]; truncated?: boolean; accounts?: PortalContact[]; rules?: DeskRules }
  return {
    leads: Array.isArray(typed.leads) ? typed.leads : [],
    truncated: typed.truncated === true,
    accounts: Array.isArray(typed.accounts) ? typed.accounts : [],
    rules: typed.rules ?? DEFAULT_SETTINGS.desk,
  }
}

export async function fetchLeads(): Promise<CrmLead[]> {
  return (await fetchLeadsPage()).leads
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

/** Marks the traveler messages on a trip as read. */
export async function markMessagesRead(id: string): Promise<CrmLead> {
  const response = await fetch('/api/crm/inbox', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id }),
  })
  const body = await readBody(response)
  if (!response.ok) throw refuse(response, body, 'The messages could not be marked read.')
  const lead = (body as { lead?: CrmLead }).lead
  if (!lead) throw new Error('The messages could not be marked read.')
  return lead
}

export async function createLead(input: DeskCreate): Promise<CrmLead> {
  const response = await fetch('/api/crm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  const body = await readBody(response)
  if (!response.ok) throw refuse(response, body, 'The enquiry could not be created.')
  const lead = (body as { lead?: CrmLead }).lead
  if (!lead) throw new Error('The enquiry could not be created.')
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

export async function fetchTeamOptions(): Promise<DeskAssignee[]> {
  const response = await fetch('/api/crm/team')
  const body = await readBody(response)
  if (!response.ok) throw refuse(response, body, 'The team could not be loaded.')
  const team = (body as { team?: DeskAssignee[] }).team
  return Array.isArray(team) ? team : []
}

export async function fetchContactDocuments(email: string): Promise<CustomerDocument[]> {
  const response = await fetch(`/api/crm/contact-file?email=${encodeURIComponent(email)}`)
  const body = await readBody(response)
  if (!response.ok) throw refuse(response, body, 'Customer documents could not be loaded.')
  const docs = (body as { documents?: CustomerDocument[] }).documents
  return Array.isArray(docs) ? docs : []
}

/** A customer's vault documents and saved travelers (with passport details), for the trip page. */
export async function fetchContactFile(email: string): Promise<{ documents: CustomerDocument[]; travelers: AccountTraveler[] }> {
  const response = await fetch(`/api/crm/contact-file?email=${encodeURIComponent(email)}`)
  const body = await readBody(response)
  if (!response.ok) throw refuse(response, body, 'Customer details could not be loaded.')
  const typed = body as { documents?: CustomerDocument[]; travelers?: AccountTraveler[] }
  return { documents: Array.isArray(typed.documents) ? typed.documents : [], travelers: Array.isArray(typed.travelers) ? typed.travelers : [] }
}

export async function copyContactDocumentToTrip(email: string, docId: string, leadId: string): Promise<CrmLead> {
  const response = await fetch('/api/crm/contact-file', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, docId, leadId }),
  })
  const body = await readBody(response)
  if (!response.ok) throw refuse(response, body, 'The document could not be attached to that trip.')
  const lead = (body as { lead?: CrmLead }).lead
  if (!lead) throw new Error('The document could not be attached to that trip.')
  return lead
}
